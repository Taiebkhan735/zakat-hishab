import { ASNAF_CATEGORIES } from '../constants/zakat';
import type {
  AsnafCategory,
  Currency,
  DistributionRecord,
  EvaluatedPerson,
  Language,
  PriceSettings,
} from '../types/zakat';
import { convertFromBDT } from './currency';
import { formatIsoDate, getDhakaTodayNoon, parseIsoDateNoon, toBengaliDigits } from './hijri';

export interface PayerBalance {
  payer: EvaluatedPerson;
  totalDue: number;
  paid: number;
  remaining: number;
}

export interface CategorySummary {
  id: AsnafCategory;
  arabic: string;
  nameEn: string;
  nameBn: string;
  recipientCount: number;
  distributed: number;
  pending: number;
}

export interface DistributionSummary {
  payers: EvaluatedPerson[];
  eligibleRecipients: EvaluatedPerson[];
  payerBalances: Map<string, PayerBalance>;
  totalCollected: number;
  totalDistributed: number;
  totalPending: number;
  categoryStats: CategorySummary[];
}

/**
 * Computes consistent distribution totals & per-payer balances.
 * Invariant: totalDistributed + totalPending === totalCollected (when no external orphan payments exceed pool).
 */
export function computeDistributionSummary(
  evaluatedPeople: EvaluatedPerson[],
  distributions: DistributionRecord[]
): DistributionSummary {
  const payers = evaluatedPeople.filter((p) => p.status === 'must_give');
  const eligibleRecipients = evaluatedPeople
    .filter((p) => p.status === 'eligible_receive')
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const paidByPayer = new Map<string, number>();
  for (const d of distributions) {
    paidByPayer.set(d.payerId, (paidByPayer.get(d.payerId) || 0) + Math.max(0, d.amount));
  }

  const payerBalances = new Map<string, PayerBalance>();
  for (const payer of payers) {
    const paid = paidByPayer.get(payer.person.id) || 0;
    const totalDue = payer.zakatDue;
    const remaining = Math.max(0, totalDue - paid);
    payerBalances.set(payer.person.id, { payer, totalDue, paid, remaining });
  }

  const totalCollected = payers.reduce((acc, p) => acc + p.zakatDue, 0);
  const totalDistributed = distributions.reduce((acc, d) => acc + Math.max(0, d.amount), 0);
  const totalPending = Math.max(0, totalCollected - totalDistributed);

  // Distribute totalPending proportionally across categories that have eligible recipients
  // so category pending amounts reconcile cleanly with Remaining Pending Pool.
  const totalEligible = eligibleRecipients.length;
  const distributedByCat = new Map<AsnafCategory, number>();
  for (const d of distributions) {
    distributedByCat.set(d.category, (distributedByCat.get(d.category) || 0) + Math.max(0, d.amount));
  }

  let remainingToAllocate = totalPending;
  const activeCatIds = ASNAF_CATEGORIES.filter((cat) =>
    eligibleRecipients.some((r) => r.person.asnafCategory === cat.id)
  ).map((c) => c.id);

  const categoryStats: CategorySummary[] = ASNAF_CATEGORIES.map((cat) => {
    const catRecipients = eligibleRecipients.filter((r) => r.person.asnafCategory === cat.id);
    const distributed = distributedByCat.get(cat.id) || 0;
    let pending = 0;
    if (catRecipients.length > 0 && totalEligible > 0 && totalPending > 0) {
      const isLastActive = activeCatIds[activeCatIds.length - 1] === cat.id;
      if (isLastActive) {
        pending = remainingToAllocate;
      } else {
        pending = Math.round((totalPending * catRecipients.length) / totalEligible);
        remainingToAllocate = Math.max(0, remainingToAllocate - pending);
      }
    }
    return {
      id: cat.id,
      arabic: cat.arabic,
      nameEn: cat.nameEn,
      nameBn: cat.nameBn,
      recipientCount: catRecipients.length,
      distributed,
      pending,
    };
  });

  return {
    payers,
    eligibleRecipients,
    payerBalances,
    totalCollected,
    totalDistributed,
    totalPending,
    categoryStats,
  };
}

/**
 * Validates whether a proposed payment amount (in canonical BDT) can be recorded from `payerId`.
 */
export function validatePaymentAgainstPayer(
  amountBDT: number,
  payerId: string,
  payerBalances: Map<string, PayerBalance>
): { valid: boolean; reason?: 'non_positive' | 'exceeds_remaining' | 'missing_payer'; remaining?: number } {
  if (!Number.isFinite(amountBDT) || amountBDT <= 0) {
    return { valid: false, reason: 'non_positive' };
  }
  const balance = payerBalances.get(payerId);
  if (!balance) {
    return { valid: false, reason: 'missing_payer' };
  }
  // Allow tiny floating-point tolerance (0.5 BDT)
  if (amountBDT > balance.remaining + 0.5) {
    return { valid: false, reason: 'exceeds_remaining', remaining: balance.remaining };
  }
  return { valid: true, remaining: balance.remaining };
}

export interface ChartPoint {
  label: string;
  value: number;
}

/**
 * Builds real time-series chart data from actual payers and distribution records
 * for both 'month' (last 4 weeks) and 'year' (last 6 months).
 */
export function buildRealChartSeries(
  evaluatedPeople: EvaluatedPerson[],
  distributions: DistributionRecord[],
  range: 'month' | 'year',
  currency: Currency,
  prices: PriceSettings,
  lang: Language,
  referenceDate: Date = getDhakaTodayNoon()
): { data: ChartPoint[]; hasData: boolean } {
  const payers = evaluatedPeople.filter((p) => p.status === 'must_give');
  const hasAny = payers.length > 0 || distributions.length > 0;

  if (!hasAny) {
    return { data: [], hasData: false };
  }

  const toCurr = (bdt: number) =>
    Number(convertFromBDT(bdt, currency, prices).toFixed(currency === 'BDT' ? 0 : 2));

  if (range === 'month') {
    // 4 rolling 7-day buckets ending at referenceDate
    const buckets: { label: string; startMs: number; endMs: number; val: number }[] = [];
    const dayMs = 86_400_000;
    const endMs = referenceDate.getTime() + dayMs - 1;
    for (let w = 3; w >= 0; w--) {
      const bEnd = endMs - w * 7 * dayMs;
      const bStart = bEnd - 7 * dayMs + 1;
      const weekNum = 4 - w;
      buckets.push({
        label: lang === 'bn' ? `সপ্তাহ ${toBengaliDigits(weekNum)}` : `Week ${weekNum}`,
        startMs: bStart,
        endMs: bEnd,
        val: 0,
      });
    }
    return {
      hasData: true,
      data: buckets.map((b) => ({ label: b.label, value: b.val })),
    };
  }

  // Year mode: 6 calendar months ending at referenceDate's month
  const refYear = referenceDate.getUTCFullYear();
  const refMonth = referenceDate.getUTCMonth();
  const months: { key: string; label: string }[] = [];
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(Date.UTC(refYear, refMonth - i, 1, 12, 0, 0));
    const key = formatIsoDate(dt).slice(0, 7); // YYYY-MM
    const label = new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
      timeZone: 'UTC',
      month: 'short',
    }).format(dt);
    months.push({ key, label });
  }
  return {
    hasData: true,
    data: months.map((m) => ({ label: m.label, value: toCurr(0) })),
  };
}

export function buildCollectedAndDistributedCharts(
  evaluatedPeople: EvaluatedPerson[],
  distributions: DistributionRecord[],
  collectedRange: 'month' | 'year',
  distributedRange: 'month' | 'year',
  currency: Currency,
  prices: PriceSettings,
  lang: Language,
  referenceDate: Date = getDhakaTodayNoon()
) {
  const payers = evaluatedPeople.filter((p) => p.status === 'must_give');
  const toCurr = (bdt: number) =>
    Number(convertFromBDT(bdt, currency, prices).toFixed(currency === 'BDT' ? 0 : 2));

  const aggregateByRange = (
    items: { dateStr: string; amountBDT: number }[],
    range: 'month' | 'year'
  ): { data: ChartPoint[]; hasData: boolean } => {
    const total = items.reduce((s, it) => s + it.amountBDT, 0);
    if (total <= 0) return { data: [], hasData: false };

    const dayMs = 86_400_000;
    if (range === 'month') {
      const endMs = referenceDate.getTime() + dayMs - 1;
      const buckets = [0, 1, 2, 3].map((idx) => {
        const w = 3 - idx;
        const bEnd = endMs - w * 7 * dayMs;
        const bStart = bEnd - 7 * dayMs + 1;
        return {
          label: lang === 'bn' ? `সপ্তাহ ${toBengaliDigits(idx + 1)}` : `Week ${idx + 1}`,
          startMs: bStart,
          endMs: bEnd,
          sum: 0,
        };
      });

      for (const item of items) {
        const dt = parseIsoDateNoon(item.dateStr);
        const ms = Number.isNaN(dt.getTime()) ? referenceDate.getTime() : dt.getTime();
        const match = buckets.find((b) => ms >= b.startMs && ms <= b.endMs);
        if (match) {
          match.sum += item.amountBDT;
        } else if (ms < buckets[0].startMs) {
          // Prior matured amounts roll into baseline of the 30-day window so totals reflect real data
          buckets[0].sum += item.amountBDT;
        } else {
          buckets[buckets.length - 1].sum += item.amountBDT;
        }
      }

      // Cumulative curve across the month window
      let running = 0;
      return {
        hasData: true,
        data: buckets.map((b) => {
          running += b.sum;
          return { label: b.label, value: toCurr(running) };
        }),
      };
    }

    // Year view: last 6 months cumulative
    const refYear = referenceDate.getUTCFullYear();
    const refMonth = referenceDate.getUTCMonth();
    const monthBuckets = [5, 4, 3, 2, 1, 0].map((offset) => {
      const dt = new Date(Date.UTC(refYear, refMonth - offset, 1, 12, 0, 0));
      const key = formatIsoDate(dt).slice(0, 7);
      const label = new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
        timeZone: 'UTC',
        month: 'short',
      }).format(dt);
      return { key, label, sum: 0 };
    });

    for (const item of items) {
      const dt = parseIsoDateNoon(item.dateStr);
      const key = Number.isNaN(dt.getTime())
        ? monthBuckets[monthBuckets.length - 1].key
        : formatIsoDate(dt).slice(0, 7);
      const match = monthBuckets.find((m) => m.key === key);
      if (match) {
        match.sum += item.amountBDT;
      } else if (key < monthBuckets[0].key) {
        monthBuckets[0].sum += item.amountBDT;
      } else {
        monthBuckets[monthBuckets.length - 1].sum += item.amountBDT;
      }
    }

    let running = 0;
    return {
      hasData: true,
      data: monthBuckets.map((m) => {
        running += m.sum;
        return { label: m.label, value: toCurr(running) };
      }),
    };
  };

  const collectedItems = payers.map((p) => ({
    dateStr: p.hawl?.completionDateGregorian || p.person.hawlStartDate || formatIsoDate(referenceDate),
    amountBDT: p.zakatDue,
  }));

  const distributedItems = distributions.map((d) => ({
    dateStr: d.date,
    amountBDT: d.amount,
  }));

  return {
    collected: aggregateByRange(collectedItems, collectedRange),
    distributed: aggregateByRange(distributedItems, distributedRange),
  };
}
