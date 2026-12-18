import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CALCULATOR_INPUT,
  DEFAULT_PRICES,
  DEFAULT_RULES,
} from '../../data/seedData';
import type {
  CalculatorInput,
  DistributionRecord,
  EligibilityRules,
  PersonRecord,
  PriceSettings,
} from '../../types/zakat';
import { GOLD_NISAB_GRAMS, SILVER_NISAB_GRAMS } from '../../constants/zakat';
import { evaluateHawl, parseIsoDateNoon } from '../hijri';
import {
  calculateZakatFromForm,
  computeNisabValueBDT,
  evaluatePersonStatus,
} from '../zakatRules';
import {
  computeDistributionSummary,
  validatePaymentAgainstPayer,
} from '../distribution';
import { exportPeopleToCsv, importPeopleFromCsv } from '../csv';

const PRICING: PriceSettings = {
  ...DEFAULT_PRICES,
  goldPricePerGramBDT: 10000,
  silverPricePerGramBDT: 200,
};

const RULES: EligibilityRules = {
  ...DEFAULT_RULES,
  madhhab: 'hanafi',
  nisabStandard: 'silver',
  zakatRate: 0.025,
};

const REF_DATE = parseIsoDateNoon('2026-12-18');

function makeCalcInput(overrides: Partial<CalculatorInput> = {}): CalculatorInput {
  return {
    ...DEFAULT_CALCULATOR_INPUT,
    cashInHand: 0,
    bankBalance: 0,
    goldGrams: 0,
    goldKarat: 24,
    silverGrams: 0,
    businessInventory: 0,
    receivables: 0,
    investments: 0,
    otherAssets: 0,
    immediateDebts: 0,
    billsDue: 0,
    loansDueThisYear: 0,
    hawlStartDate: '2025-12-01', // > 1 lunar year before 2026-12-18
    ...overrides,
  };
}

function makePerson(overrides: Partial<PersonRecord> = {}): PersonRecord {
  return {
    id: 'test-1',
    name: 'Test Person',
    familySize: 4,
    monthlyIncome: 10000,
    totalAssets: 0,
    debts: 0,
    dependents: 2,
    isSayyidHashimi: false,
    isMuslim: true,
    isAdultSaneFree: true,
    relationToPayer: 'none',
    asnafCategory: 'fuqara',
    hawlStartDate: '2025-12-01',
    occupation: 'Worker',
    area: 'Dhaka',
    notes: '',
    ...overrides,
  };
}

describe('Nisab & Zakat Calculator Tests', () => {
  it('computes Silver (612.36g) and Gold (87.48g) Nisab thresholds accurately', () => {
    expect(computeNisabValueBDT(PRICING, 'silver')).toBeCloseTo(SILVER_NISAB_GRAMS * 200, 4);
    expect(computeNisabValueBDT(PRICING, 'gold')).toBeCloseTo(GOLD_NISAB_GRAMS * 10000, 4);
  });

  it('marks wealth exactly equal to Nisab as obligatory (2.5%)', () => {
    const silverNisab = computeNisabValueBDT(PRICING, 'silver'); // 122,472
    const res = calculateZakatFromForm(
      makeCalcInput({ cashInHand: silverNisab }),
      PRICING,
      RULES,
      'en',
      REF_DATE
    );
    expect(res.meetsNisab).toBe(true);
    expect(res.isObligatory).toBe(true);
    expect(res.zakatDue).toBeCloseTo(silverNisab * 0.025, 4);
  });

  it('marks 1 unit below Nisab as NOT obligatory', () => {
    const silverNisab = computeNisabValueBDT(PRICING, 'silver');
    const res = calculateZakatFromForm(
      makeCalcInput({ cashInHand: silverNisab - 1 }),
      PRICING,
      RULES,
      'en',
      REF_DATE
    );
    expect(res.meetsNisab).toBe(false);
    expect(res.isObligatory).toBe(false);
    expect(res.zakatDue).toBe(0);
  });

  it('handles zero, empty/NaN fields, decimals, very large numbers, and debts > assets without negative net', () => {
    const zeroRes = calculateZakatFromForm(makeCalcInput(), PRICING, RULES, 'en', REF_DATE);
    expect(zeroRes.netZakatableWealth).toBe(0);
    expect(zeroRes.zakatDue).toBe(0);
    expect(zeroRes.isObligatory).toBe(false);

    const nanRes = calculateZakatFromForm(
      makeCalcInput({ cashInHand: Number.NaN, immediateDebts: -500 }),
      PRICING,
      RULES,
      'en',
      REF_DATE
    );
    expect(nanRes.grossAssets).toBe(0);
    expect(nanRes.totalDeductions).toBe(0);

    const debtsGreater = calculateZakatFromForm(
      makeCalcInput({ cashInHand: 50000, immediateDebts: 150000 }),
      PRICING,
      RULES,
      'en',
      REF_DATE
    );
    expect(debtsGreater.netZakatableWealth).toBe(0);
    expect(debtsGreater.zakatDue).toBe(0);

    const largeRes = calculateZakatFromForm(
      makeCalcInput({ cashInHand: 500_000_000.5, goldGrams: 12.25, goldKarat: 22 }),
      PRICING,
      RULES,
      'en',
      REF_DATE
    );
    const expectedGold = 12.25 * (22 / 24) * 10000;
    expect(largeRes.goldValue).toBeCloseTo(expectedGold, 4);
    expect(largeRes.zakatDue).toBeCloseTo((500_000_000.5 + expectedGold) * 0.025, 2);
  });

  it('adjusts gold purity by karat (22K = 22/24, 21K = 21/24, 18K = 18/24)', () => {
    const res22 = calculateZakatFromForm(
      makeCalcInput({ goldGrams: 24, goldKarat: 22 }),
      PRICING,
      RULES,
      'en',
      REF_DATE
    );
    expect(res22.goldValue).toBeCloseTo(220000, 4);

    const res18 = calculateZakatFromForm(
      makeCalcInput({ goldGrams: 24, goldKarat: 18 }),
      PRICING,
      RULES,
      'en',
      REF_DATE
    );
    expect(res18.goldValue).toBeCloseTo(180000, 4);
  });
});

describe('Hijri Hawl & Eligibility Tests', () => {
  it('uses Hijri lunar year (~354 days), NOT 365 Gregorian days', () => {
    // 2025-12-22 to 2026-12-18 is 361 days (> 1 lunar year of 354/355 days, < 365 days!)
    const hawl = evaluateHawl('2025-12-22', REF_DATE, 'en');
    expect(hawl).not.toBeNull();
    expect(hawl!.totalHawlDays).toBeLessThan(360);
    expect(hawl!.isComplete).toBe(true);
    expect(hawl!.daysRemaining).toBe(0);
  });

  it('marks person with Nisab but incomplete Hawl as Neither (never Must give and never Eligible to receive)', () => {
    const person = makePerson({
      totalAssets: 500000,
      hawlStartDate: '2026-06-01', // ~6 months before 2026-12-18
      asnafCategory: 'fuqara',
    });
    const ev = evaluatePersonStatus(person, PRICING, RULES, 'en', REF_DATE);
    expect(ev.status).toBe('neither');
    expect(ev.zakatDue).toBe(0);
    expect(ev.hawl?.isComplete).toBe(false);
    expect(ev.hawl?.daysRemaining).toBeGreaterThan(0);
  });

  it('enforces immediate family exclusions, Sayyid/non-Muslim Madhhab flags, and dynamic re-evaluation', () => {
    const parent = makePerson({ totalAssets: 10000, relationToPayer: 'parent_grandparent' });
    expect(evaluatePersonStatus(parent, PRICING, RULES, 'en', REF_DATE).status).toBe('neither');

    const spouse = makePerson({ totalAssets: 10000, relationToPayer: 'spouse' });
    expect(evaluatePersonStatus(spouse, PRICING, RULES, 'en', REF_DATE).status).toBe('neither');

    const sayyid = makePerson({ totalAssets: 10000, isSayyidHashimi: true });
    expect(evaluatePersonStatus(sayyid, PRICING, RULES, 'en', REF_DATE).status).toBe('neither');
    const allowSayyidRules: EligibilityRules = { ...RULES, allowSayyidRecipients: true };
    expect(evaluatePersonStatus(sayyid, PRICING, allowSayyidRules, 'en', REF_DATE).status).toBe(
      'eligible_receive'
    );

    const nonMuslim = makePerson({ totalAssets: 10000, isMuslim: false });
    expect(evaluatePersonStatus(nonMuslim, PRICING, RULES, 'en', REF_DATE).status).toBe('neither');
    const allowNonMuslimRules: EligibilityRules = { ...RULES, allowNonMuslimRecipients: true };
    expect(
      evaluatePersonStatus(nonMuslim, PRICING, allowNonMuslimRules, 'en', REF_DATE).status
    ).toBe('eligible_receive');
  });

  it('re-evaluates people when Nisab standard switches from Silver to Gold', () => {
    // Net wealth 300,000 is above Silver Nisab (122,472) but below Gold Nisab (874,800)
    const midWealth = makePerson({
      totalAssets: 300000,
      asnafCategory: 'masakin',
      hawlStartDate: '2025-12-01',
    });
    expect(evaluatePersonStatus(midWealth, PRICING, RULES, 'en', REF_DATE).status).toBe('must_give');

    const goldRules: EligibilityRules = { ...RULES, nisabStandard: 'gold' };
    expect(evaluatePersonStatus(midWealth, PRICING, goldRules, 'en', REF_DATE).status).toBe(
      'eligible_receive'
    );
  });
});

describe('Distribution Totals, Payment Cap & CSV Tests', () => {
  it('enforces payment <= payer remaining zakat due and keeps distributed + pending === collected', () => {
    const payer = evaluatePersonStatus(
      makePerson({ id: 'payer-1', name: 'Payer', totalAssets: 1_000_000, asnafCategory: 'none' }),
      PRICING,
      RULES,
      'en',
      REF_DATE
    );
    const receiver = evaluatePersonStatus(
      makePerson({ id: 'rec-1', name: 'Receiver', totalAssets: 5000, asnafCategory: 'fuqara' }),
      PRICING,
      RULES,
      'en',
      REF_DATE
    );
    // Payer zakatDue = 25,000
    const dists: DistributionRecord[] = [
      {
        id: 'd-1',
        payerId: 'payer-1',
        payerName: 'Payer',
        recipientId: 'rec-1',
        recipientName: 'Receiver',
        category: 'fuqara',
        amount: 15000,
        date: '2026-12-10',
        method: 'Cash',
        note: '',
      },
    ];

    const summary = computeDistributionSummary([payer, receiver], dists);
    expect(summary.totalCollected).toBe(25000);
    expect(summary.totalDistributed).toBe(15000);
    expect(summary.totalPending).toBe(10000);
    expect(summary.totalDistributed + summary.totalPending).toBe(summary.totalCollected);

    const overPay = validatePaymentAgainstPayer(12000, 'payer-1', summary.payerBalances);
    expect(overPay.valid).toBe(false);
    expect(overPay.reason).toBe('exceeds_remaining');

    const okPay = validatePaymentAgainstPayer(10000, 'payer-1', summary.payerBalances);
    expect(okPay.valid).toBe(true);
  });

  it('roundtrips Bangla text and commas inside CSV fields with UTF-8 BOM', () => {
    const person = makePerson({
      name: 'রহিমা খাতুন, বিধবা',
      area: 'ধানমন্ডি, ঢাকা',
      notes: 'বকেয়া, "জরুরি" সাহায্য প্রয়োজন',
    });
    const ev = evaluatePersonStatus(person, PRICING, RULES, 'bn', REF_DATE);
    const csv = exportPeopleToCsv([ev]);
    expect(csv.startsWith('\uFEFF')).toBe(true);

    const { imported, skipped } = importPeopleFromCsv(csv);
    expect(skipped).toBe(0);
    expect(imported).toHaveLength(1);
    expect(imported[0].name).toBe('রহিমা খাতুন, বিধবা');
    expect(imported[0].area).toBe('ধানমন্ডি, ঢাকা');
    expect(imported[0].notes).toBe('বকেয়া, "জরুরি" সাহায্য প্রয়োজন');
  });
});
