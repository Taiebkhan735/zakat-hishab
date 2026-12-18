import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Banknote,
  Building2,
  Coins,
  HeartHandshake,
  Scale,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  Currency,
  DistributionRecord,
  EligibilityRules,
  EvaluatedPerson,
  Language,
  PriceSettings,
  TabKey,
} from '../types/zakat';
import { HISTORICAL_CHART_SERIES } from '../data/seedData';
import { convertFromBDT, CURRENCY_META, formatMoney } from '../utils/currency';
import { ASNAF_CATEGORIES } from '../utils/zakatRules';
import { toBengaliDigits } from '../utils/hijri';
import { t } from '../i18n/translations';
import { CircularRing } from '../components/CircularRing';
import { WhyTooltip } from '../components/WhyTooltip';

interface DashboardPageProps {
  evaluatedPeople: EvaluatedPerson[];
  distributions: DistributionRecord[];
  prices: PriceSettings;
  rules: EligibilityRules;
  currency: Currency;
  lang: Language;
  onNavigate: (tab: TabKey) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  evaluatedPeople,
  distributions,
  prices,
  rules,
  currency,
  lang,
  onNavigate,
}) => {
  const [collectedRange, setCollectedRange] = useState<'month' | 'year'>('month');
  const [distributedRange, setDistributedRange] = useState<'month' | 'year'>('month');

  const stats = useMemo(() => {
    const totalPeople = evaluatedPeople.length;
    const payers = evaluatedPeople.filter((p) => p.status === 'must_give');
    const receivers = evaluatedPeople.filter((p) => p.status === 'eligible_receive');

    const payerPct = totalPeople > 0 ? (payers.length / totalPeople) * 100 : 0;
    const receiverPct = totalPeople > 0 ? (receivers.length / totalPeople) * 100 : 0;

    const totalZakatDue = payers.reduce((acc, p) => acc + p.zakatDue, 0);
    const totalDistributed = distributions.reduce((acc, d) => acc + d.amount, 0);
    const pendingPool = Math.max(0, totalZakatDue - totalDistributed);

    // Aggregate top 3 asset types from payers
    let cashTotal = 0;
    let goldTotal = 0;
    let businessTotal = 0;
    let investTotal = 0;

    payers.forEach(({ person }) => {
      if (person.assetMix) {
        cashTotal += person.assetMix.cash;
        goldTotal += person.assetMix.goldSilver;
        businessTotal += person.assetMix.businessGoods;
        investTotal += person.assetMix.investmentsReceivables + person.assetMix.other;
      } else {
        // Fallback approximation if person was added without assetMix breakdown
        cashTotal += person.totalAssets * 0.55;
        goldTotal += person.totalAssets * 0.25;
        businessTotal += person.totalAssets * 0.2;
      }
    });

    const totalPayerAssets = Math.max(1, cashTotal + goldTotal + businessTotal + investTotal);
    const topAssets = [
      {
        id: 'cash',
        label: lang === 'bn' ? 'নগদ ও ব্যাংক' : 'Cash & Bank',
        amount: cashTotal,
        pct: payers.length ? (cashTotal / totalPayerAssets) * 100 : 0,
        icon: Banknote,
        bg: 'bg-sky-100 text-[#4A9FE0]',
      },
      {
        id: 'gold',
        label: lang === 'bn' ? 'স্বর্ণ ও রূপা' : 'Gold & Silver',
        amount: goldTotal,
        pct: payers.length ? (goldTotal / totalPayerAssets) * 100 : 0,
        icon: Coins,
        bg: 'bg-amber-100 text-amber-600',
      },
      {
        id: 'business',
        label: lang === 'bn' ? 'ব্যবসায়িক পণ্য' : 'Business Goods',
        amount: businessTotal,
        pct: payers.length ? (businessTotal / totalPayerAssets) * 100 : 0,
        icon: Building2,
        bg: 'bg-emerald-100 text-emerald-600',
      },
    ].sort((a, b) => b.pct - a.pct);

    // Aggregate top 3 recipient categories (combining eligible people counts + distributed amounts)
    const catMap = new Map<string, { count: number; amount: number }>();
    receivers.forEach(({ person }) => {
      if (person.asnafCategory !== 'none') {
        const prev = catMap.get(person.asnafCategory) || { count: 0, amount: 0 };
        catMap.set(person.asnafCategory, { ...prev, count: prev.count + 1 });
      }
    });
    distributions.forEach((d) => {
      const prev = catMap.get(d.category) || { count: 0, amount: 0 };
      catMap.set(d.category, { ...prev, amount: prev.amount + d.amount });
    });

    const totalReceiverCount = Math.max(1, receivers.length);
    const catList = Array.from(catMap.entries())
      .map(([catId, val]) => {
        const meta = ASNAF_CATEGORIES.find((a) => a.id === catId);
        return {
          id: catId,
          label: lang === 'bn' ? meta?.nameBn.split(' (')[0] || catId : meta?.nameEn.split(' (')[0] || catId,
          count: val.count,
          amount: val.amount,
          pct: (val.count / totalReceiverCount) * 100,
        };
      })
      .sort((a, b) => b.count - a.count || b.amount - a.amount)
      .slice(0, 3);

    // Fallback placeholders when empty
    while (catList.length < 3) {
      const fallback = ASNAF_CATEGORIES[catList.length];
      if (!catList.some((c) => c.id === fallback.id)) {
        catList.push({
          id: fallback.id,
          label: lang === 'bn' ? fallback.nameBn.split(' (')[0] : fallback.nameEn.split(' (')[0],
          count: 0,
          amount: 0,
          pct: 0,
        });
      } else break;
    }

    // Hawl alerts: people above Nisab whose Hawl is due within 30 days
    const hawlDueSoon = evaluatedPeople.filter(
      (ev) => ev.netWealth >= ev.nisabThreshold && ev.hawl && ev.hawl.isDueSoon
    );

    return {
      totalPeople,
      payers,
      receivers,
      payerPct,
      receiverPct,
      totalZakatDue,
      totalDistributed,
      pendingPool,
      topAssets,
      topCategories: catList,
      hawlDueSoon,
    };
  }, [evaluatedPeople, distributions, lang]);

  // Build Recharts data in the active currency, incorporating current totals in the latest point
  const collectedChartData = useMemo(() => {
    const base = HISTORICAL_CHART_SERIES[collectedRange];
    const hasData = evaluatedPeople.length > 0 || distributions.length > 0;
    return base.map((pt, idx) => {
      const rawBDT =
        idx === base.length - 1 && hasData
          ? Math.max(pt.collected, Math.round(stats.totalZakatDue * 0.45))
          : hasData
          ? pt.collected
          : 0;
      return {
        label: pt.label,
        value: Number(convertFromBDT(rawBDT, currency, prices).toFixed(currency === 'BDT' ? 0 : 2)),
      };
    });
  }, [collectedRange, currency, prices, stats.totalZakatDue, evaluatedPeople.length, distributions.length]);

  const distributedChartData = useMemo(() => {
    const base = HISTORICAL_CHART_SERIES[distributedRange];
    const hasData = evaluatedPeople.length > 0 || distributions.length > 0;
    return base.map((pt, idx) => {
      const rawBDT =
        idx === base.length - 1 && hasData
          ? Math.max(pt.distributed, stats.totalDistributed)
          : hasData
          ? pt.distributed
          : 0;
      return {
        label: pt.label,
        value: Number(convertFromBDT(rawBDT, currency, prices).toFixed(currency === 'BDT' ? 0 : 2)),
      };
    });
  }, [distributedRange, currency, prices, stats.totalDistributed, evaluatedPeople.length, distributions.length]);

  const fmtNum = (val: number) => (lang === 'bn' ? toBengaliDigits(val) : String(val));
  const currencySymbol = CURRENCY_META[currency].symbol;

  return (
    <div className="space-y-5">
      {/* Hawl Alert Banner */}
      {stats.hawlDueSoon.length > 0 && (
        <div className="glass-subcard border-amber-300/70 bg-amber-50/75 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-amber-950">
                {t(lang, 'hawlAlertTitle')}
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                {stats.hawlDueSoon
                  .map(
                    (ev) =>
                      `${ev.person.name} (${
                        lang === 'bn'
                          ? `${toBengaliDigits(ev.hawl?.daysRemaining ?? 0)} দিন বাকি`
                          : `${ev.hawl?.daysRemaining ?? 0}d left`
                      })`
                  )
                  .join(', ')}{' '}
                — {t(lang, 'hawlAlertText')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('people')}
            className="self-start sm:self-center shrink-0 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 font-semibold text-xs px-3.5 py-1.5 transition-colors cursor-pointer"
          >
            {lang === 'bn' ? 'তালিকায় দেখুন' : 'Review in People'}
          </button>
        </div>
      )}

      {/* Two Side-by-Side Summary Cards (matching Supply Info / Borrow Info) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Zakat Payers Card (Blue) */}
        <div className="glass-card p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-800">
                {t(lang, 'payersCardTitle')}
              </h2>
              <WhyTooltip
                lang={lang}
                text={
                  lang === 'bn'
                    ? 'নিবন্ধিত ব্যক্তিদের মধ্যে যাদের নিট সম্পদ নেসাবের বেশি এবং ১ হিজরি বছর (হাওল) পূর্ণ হয়েছে।'
                    : 'Registered adults whose net wealth meets Nisab and has completed 1 Hijri lunar year (Hawl).'
                }
              />
            </div>
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-sky-100/80 text-[#2d82c4]">
              {t(lang, 'zakatablePercent')}
            </span>
          </div>

          {/* Ring + Divider Metrics */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-slate-200/60">
            <CircularRing
              percentage={stats.payerPct}
              color="#4A9FE0"
              trackColor="rgba(74, 159, 224, 0.14)"
              lang={lang}
            />
            <div className="grid grid-cols-3 gap-3 sm:gap-4 flex-1">
              <div className="sm:pr-3 sm:border-r border-slate-200/70">
                <p className="text-[11px] text-slate-500">{t(lang, 'totalZakatDue')}</p>
                <p className="text-sm sm:text-base font-bold text-slate-800 mt-0.5">
                  {formatMoney(stats.totalZakatDue, currency, prices, lang, { compact: true })}
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatMoney(stats.totalZakatDue, currency, prices, lang)}
                </p>
              </div>
              <div className="sm:px-3 sm:border-r border-slate-200/70">
                <p className="text-[11px] text-slate-500">{t(lang, 'payerCount')}</p>
                <p className="text-sm sm:text-base font-bold text-slate-800 mt-0.5">
                  {fmtNum(stats.payers.length)}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    / {fmtNum(stats.totalPeople)}
                  </span>
                </p>
                <p className="text-[11px] text-[#4A9FE0] font-medium">
                  {lang === 'bn' ? 'সাহিবে নেসাব' : 'Sahib-e-Nisab'}
                </p>
              </div>
              <div className="sm:pl-2">
                <p className="text-[11px] text-slate-500">{t(lang, 'activeStandard')}</p>
                <p className="text-sm sm:text-base font-bold text-slate-800 mt-0.5 capitalize">
                  {rules.nisabStandard === 'silver'
                    ? lang === 'bn'
                      ? 'রূপা'
                      : 'Silver'
                    : lang === 'bn'
                    ? 'স্বর্ণ'
                    : 'Gold'}
                </p>
                <p className="text-[11px] text-slate-400">
                  {rules.nisabStandard === 'silver'
                    ? lang === 'bn'
                      ? '৬১২.৩৬ গ্রাম'
                      : '612.36g'
                    : lang === 'bn'
                    ? '৮৭.৪৮ গ্রাম'
                    : '87.48g'}
                </p>
              </div>
            </div>
          </div>

          {/* Top 3 Asset Types */}
          <div className="pt-4">
            <p className="text-xs font-medium text-slate-500 mb-3">{t(lang, 'top3Assets')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {stats.topAssets.map((asset) => {
                const Icon = asset.icon;
                const pctStr = `${asset.pct.toFixed(1)}%`;
                return (
                  <div key={asset.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${asset.bg}`}>
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-xs font-semibold text-slate-700 truncate">
                          {asset.label}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-slate-800 shrink-0">
                        {lang === 'bn' ? toBengaliDigits(pctStr) : pctStr}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#4A9FE0] transition-all duration-500"
                        style={{ width: `${Math.min(100, asset.pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Zakat Receivers Card (Orange) */}
        <div className="glass-card p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-800">
                {t(lang, 'receiversCardTitle')}
              </h2>
              <WhyTooltip
                lang={lang}
                text={
                  lang === 'bn'
                    ? 'কুরআন (৯:৬০) বর্ণিত ৮টি খাতের অন্তর্ভুক্ত ও নেসাবের নিচে থাকা ব্যক্তি (অযোগ্য আত্মীয় ও মাজহাব শর্ত বাদে)।'
                    : 'Individuals below Nisab belonging to one of the 8 Qur’anic categories (9:60) and passing configured Madhhab checks.'
                }
              />
            </div>
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-orange-100/80 text-[#c9722c]">
              {t(lang, 'eligiblePercent')}
            </span>
          </div>

          {/* Ring + Divider Metrics */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-slate-200/60">
            <CircularRing
              percentage={stats.receiverPct}
              color="#F0A060"
              trackColor="rgba(240, 160, 96, 0.16)"
              lang={lang}
            />
            <div className="grid grid-cols-3 gap-3 sm:gap-4 flex-1">
              <div className="sm:pr-3 sm:border-r border-slate-200/70">
                <p className="text-[11px] text-slate-500">{t(lang, 'eligibleCount')}</p>
                <p className="text-sm sm:text-base font-bold text-slate-800 mt-0.5">
                  {fmtNum(stats.receivers.length)}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    / {fmtNum(stats.totalPeople)}
                  </span>
                </p>
                <p className="text-[11px] text-[#c9722c] font-medium">
                  {lang === 'bn' ? '৮ খাত (৯:৬০)' : '8 Asnaf (9:60)'}
                </p>
              </div>
              <div className="sm:px-3 sm:border-r border-slate-200/70">
                <p className="text-[11px] text-slate-500">{t(lang, 'distributedLabel')}</p>
                <p className="text-sm sm:text-base font-bold text-slate-800 mt-0.5">
                  {formatMoney(stats.totalDistributed, currency, prices, lang, { compact: true })}
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatMoney(stats.totalDistributed, currency, prices, lang)}
                </p>
              </div>
              <div className="sm:pl-2">
                <p className="text-[11px] text-slate-500">{t(lang, 'pendingLabel')}</p>
                <p className="text-sm sm:text-base font-bold text-slate-800 mt-0.5">
                  {formatMoney(stats.pendingPool, currency, prices, lang, { compact: true })}
                </p>
                <p className="text-[11px] text-slate-400">
                  {lang === 'bn' ? 'বণ্টন বাকি' : 'To distribute'}
                </p>
              </div>
            </div>
          </div>

          {/* Top 3 Recipient Categories */}
          <div className="pt-4">
            <p className="text-xs font-medium text-slate-500 mb-3">{t(lang, 'top3Categories')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {stats.topCategories.map((cat, idx) => {
                const Icon = idx === 0 ? Users : idx === 1 ? Wallet : HeartHandshake;
                const pctStr = `${cat.pct.toFixed(1)}%`;
                return (
                  <div key={cat.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-orange-100 text-[#c9722c] flex items-center justify-center shrink-0">
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-xs font-semibold text-slate-700 truncate">
                          {cat.label}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-slate-800 shrink-0">
                        {lang === 'bn' ? toBengaliDigits(pctStr) : pctStr}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#F0A060] transition-all duration-500"
                        style={{ width: `${Math.min(100, cat.pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Two Smooth Line/Area Charts Below */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Zakat Collected Chart (Blue) */}
        <div className="glass-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-800">
                {t(lang, 'chartCollected')}
              </h3>
              <p className="text-xs text-slate-400">
                {lang === 'bn' ? 'যাকাত তহবিল সংগ্রহের প্রবণতা' : 'Cumulative zakat payable & collected'}
              </p>
            </div>
            <select
              value={collectedRange}
              onChange={(e) => setCollectedRange(e.target.value as 'month' | 'year')}
              className="glass-pill rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
              aria-label="Collected chart timeframe"
            >
              <option value="month">{t(lang, 'periodMonth')}</option>
              <option value="year">{t(lang, 'periodYear')}</option>
            </select>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={collectedChartData} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="zakatBlueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4A9FE0" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#4A9FE0" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.18)" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={54}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) =>
                    `${currencySymbol}${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`
                  }
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid rgba(255,255,255,0.9)',
                    backgroundColor: 'rgba(255,255,255,0.95)',
                    boxShadow: '0 8px 24px rgba(30,50,80,0.12)',
                    fontSize: '12px',
                  }}
                  formatter={(value: number) => [
                    `${currencySymbol}${value.toLocaleString()}`,
                    t(lang, 'chartCollected'),
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#4A9FE0"
                  strokeWidth={2.6}
                  fillOpacity={1}
                  fill="url(#zakatBlueGrad)"
                  activeDot={{ r: 5, fill: '#4A9FE0', stroke: '#fff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Zakat Distributed Chart (Orange) */}
        <div className="glass-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-800">
                {t(lang, 'chartDistributed')}
              </h3>
              <p className="text-xs text-slate-400">
                {lang === 'bn' ? '৮টি খাতে যাকাত বণ্টনের প্রবণতা' : 'Disbursements across 8 eligible categories'}
              </p>
            </div>
            <select
              value={distributedRange}
              onChange={(e) => setDistributedRange(e.target.value as 'month' | 'year')}
              className="glass-pill rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
              aria-label="Distributed chart timeframe"
            >
              <option value="month">{t(lang, 'periodMonth')}</option>
              <option value="year">{t(lang, 'periodYear')}</option>
            </select>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={distributedChartData} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="zakatOrangeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F0A060" stopOpacity={0.34} />
                    <stop offset="95%" stopColor="#F0A060" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.18)" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={54}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(v) =>
                    `${currencySymbol}${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`
                  }
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid rgba(255,255,255,0.9)',
                    backgroundColor: 'rgba(255,255,255,0.95)',
                    boxShadow: '0 8px 24px rgba(30,50,80,0.12)',
                    fontSize: '12px',
                  }}
                  formatter={(value: number) => [
                    `${currencySymbol}${value.toLocaleString()}`,
                    t(lang, 'chartDistributed'),
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#F0A060"
                  strokeWidth={2.6}
                  fillOpacity={1}
                  fill="url(#zakatOrangeGrad)"
                  activeDot={{ r: 5, fill: '#F0A060', stroke: '#fff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Quick Fiqh Overview Pill Strip */}
      <div className="glass-subcard px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-[#4A9FE0]" />
          <span>
            {lang === 'bn'
              ? `সক্রিয় মাজহাব: ${rules.madhhab.toUpperCase()} • যাকাত হার ২.৫%`
              : `Active Madhhab: ${rules.madhhab.charAt(0).toUpperCase() + rules.madhhab.slice(1)} • Zakat Rate 2.5%`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="text-[#4A9FE0] hover:underline font-medium cursor-pointer"
        >
          {lang === 'bn' ? 'মাজহাব ও যোগ্যতা নিয়ম কনফিগার করুন →' : 'Configure Madhhab & eligibility rules →'}
        </button>
      </div>
    </div>
  );
};
