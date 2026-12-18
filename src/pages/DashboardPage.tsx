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
  BarChart3,
  Briefcase,
  Building2,
  Coins,
  HeartHandshake,
  Scale,
  Users,
  Wallet,
} from 'lucide-react';
import { CURRENCY_META, MADHHAB_DETAILS } from '../constants/zakat';
import type {
  Currency,
  DistributionRecord,
  EligibilityRules,
  EvaluatedPerson,
  Language,
  PriceSettings,
  TabKey,
} from '../types/zakat';
import { formatMoney, formatShortNumber } from '../utils/currency';
import { buildCollectedAndDistributedCharts, computeDistributionSummary } from '../utils/distribution';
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

  const distSummary = useMemo(
    () => computeDistributionSummary(evaluatedPeople, distributions),
    [evaluatedPeople, distributions]
  );

  const stats = useMemo(() => {
    const totalPeople = evaluatedPeople.length;
    const payers = distSummary.payers;
    const receivers = distSummary.eligibleRecipients;

    const payerPct = totalPeople > 0 ? (payers.length / totalPeople) * 100 : 0;
    const receiverPct = totalPeople > 0 ? (receivers.length / totalPeople) * 100 : 0;

    // Aggregate top 3 asset types across all 4 zakatable asset classes from real payers
    let cashTotal = 0;
    let goldTotal = 0;
    let businessTotal = 0;
    let investTotal = 0;

    payers.forEach(({ person }) => {
      if (person.assetMix) {
        cashTotal += Math.max(0, person.assetMix.cash);
        goldTotal += Math.max(0, person.assetMix.goldSilver);
        businessTotal += Math.max(0, person.assetMix.businessGoods);
        investTotal += Math.max(0, person.assetMix.investmentsReceivables + person.assetMix.other);
      } else {
        cashTotal += Math.max(0, person.totalAssets) * 0.55;
        goldTotal += Math.max(0, person.totalAssets) * 0.25;
        businessTotal += Math.max(0, person.totalAssets) * 0.2;
      }
    });

    const totalPayerAssets = cashTotal + goldTotal + businessTotal + investTotal;
    const assetPool = [
      {
        id: 'cash',
        label: lang === 'bn' ? 'নগদ ও ব্যাংক' : 'Cash & Bank',
        amount: cashTotal,
        pct: totalPayerAssets > 0 ? (cashTotal / totalPayerAssets) * 100 : 0,
        icon: Banknote,
        bg: 'bg-sky-100 text-[#1f6fb0]',
      },
      {
        id: 'gold',
        label: lang === 'bn' ? 'স্বর্ণ ও রূপা' : 'Gold & Silver',
        amount: goldTotal,
        pct: totalPayerAssets > 0 ? (goldTotal / totalPayerAssets) * 100 : 0,
        icon: Coins,
        bg: 'bg-amber-100 text-amber-800',
      },
      {
        id: 'business',
        label: lang === 'bn' ? 'ব্যবসায়িক পণ্য' : 'Business Goods',
        amount: businessTotal,
        pct: totalPayerAssets > 0 ? (businessTotal / totalPayerAssets) * 100 : 0,
        icon: Building2,
        bg: 'bg-emerald-100 text-emerald-800',
      },
      {
        id: 'investments',
        label: lang === 'bn' ? 'বিনিয়োগ ও পাওনা' : 'Investments',
        amount: investTotal,
        pct: totalPayerAssets > 0 ? (investTotal / totalPayerAssets) * 100 : 0,
        icon: Briefcase,
        bg: 'bg-indigo-100 text-indigo-700',
      },
    ];

    const topAssets =
      totalPayerAssets > 0
        ? [...assetPool].sort((a, b) => b.amount - a.amount).slice(0, 3)
        : assetPool.slice(0, 3);

    // Top 3 recipient categories based on actual eligible recipients & disbursements
    const totalReceiverCount = receivers.length;
    const catList = distSummary.categoryStats
      .map((c) => ({
        id: c.id,
        label: lang === 'bn' ? c.nameBn.split(' (')[0] : c.nameEn.split(' (')[0],
        count: c.recipientCount,
        amount: c.distributed,
        pct: totalReceiverCount > 0 ? (c.recipientCount / totalReceiverCount) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count || b.amount - a.amount)
      .slice(0, 3);

    // Hawl alerts: split cleanly into matured (complete) vs completing soon (<= 30 days)
    const hawlDueSoon = evaluatedPeople.filter(
      (ev) => ev.netWealth >= ev.nisabThreshold && ev.hawl && ev.hawl.isDueSoon
    );
    const hawlMatured = evaluatedPeople.filter(
      (ev) => ev.netWealth >= ev.nisabThreshold && ev.hawl && ev.hawl.isComplete
    );

    return {
      totalPeople,
      payers,
      receivers,
      payerPct,
      receiverPct,
      totalZakatDue: distSummary.totalCollected,
      totalDistributed: distSummary.totalDistributed,
      pendingPool: distSummary.totalPending,
      topAssets,
      topCategories: catList,
      hawlDueSoon,
      hawlMatured,
    };
  }, [evaluatedPeople, distSummary, lang]);

  const charts = useMemo(
    () =>
      buildCollectedAndDistributedCharts(
        evaluatedPeople,
        distributions,
        collectedRange,
        distributedRange,
        currency,
        prices,
        lang
      ),
    [evaluatedPeople, distributions, collectedRange, distributedRange, currency, prices, lang]
  );

  const fmtNum = (val: number) => (lang === 'bn' ? toBengaliDigits(val) : String(val));
  const currencySymbol = CURRENCY_META[currency].symbol;
  const madhhabName =
    lang === 'bn' ? MADHHAB_DETAILS[rules.madhhab].shortBn : MADHHAB_DETAILS[rules.madhhab].shortEn;

  const hasAlerts = stats.hawlDueSoon.length > 0 || stats.hawlMatured.length > 0;

  return (
    <div className="space-y-5">
      {/* Unified Hawl & Zakat Status Banner (matches top-right bell alerts) */}
      {hasAlerts && (
        <div className="glass-subcard border-amber-300/70 bg-amber-50/80 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/25 text-amber-800 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="text-xs leading-relaxed text-amber-900">
              <p className="font-semibold text-amber-950">{t(lang, 'hawlAlertTitle')}</p>
              {stats.hawlDueSoon.length > 0 && (
                <p className="mt-0.5">
                  <span className="font-semibold">
                    {lang === 'bn' ? 'শীঘ্রই পূর্ণ হবে:' : 'Due soon:'}
                  </span>{' '}
                  {stats.hawlDueSoon
                    .map(
                      (ev) =>
                        `${ev.person.name} (${
                          lang === 'bn'
                            ? `${toBengaliDigits(ev.hawl?.daysRemaining ?? 0)} দিন বাকি`
                            : `${ev.hawl?.daysRemaining ?? 0}d left`
                        })`
                    )
                    .join(', ')}
                </p>
              )}
              {stats.hawlMatured.length > 0 && (
                <p className="mt-0.5">
                  <span className="font-semibold">
                    {lang === 'bn' ? 'হাওল পূর্ণ (যাকাত ফরজ):' : 'Hawl complete (Zakat due):'}
                  </span>{' '}
                  {stats.hawlMatured.map((ev) => ev.person.name).join(', ')}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('people')}
            className="self-start sm:self-center shrink-0 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-950 font-semibold text-xs px-4 min-h-[44px] sm:min-h-[36px] transition-colors cursor-pointer"
          >
            {lang === 'bn' ? 'তালিকায় দেখুন' : 'Review in People'}
          </button>
        </div>
      )}

      {/* Two Side-by-Side Summary Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Zakat Payers Card (Blue) */}
        <div className="glass-card p-5 sm:p-6 flex flex-col justify-between h-full">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-base font-semibold text-slate-800 truncate">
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
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-sky-100/90 text-[#1f6fb0] shrink-0">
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
              label={t(lang, 'zakatablePercent')}
            />
            <div className="grid grid-cols-3 gap-3 sm:gap-4 flex-1 min-w-0">
              <div className="sm:pr-3 sm:border-r border-slate-200/70 min-w-0">
                <p className="text-[11px] text-slate-500">{t(lang, 'totalZakatDue')}</p>
                <p className="text-sm sm:text-base font-bold text-slate-800 mt-0.5 truncate">
                  {formatMoney(stats.totalZakatDue, currency, prices, lang, { compact: true })}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {formatMoney(stats.totalZakatDue, currency, prices, lang)}
                </p>
              </div>
              <div className="sm:px-3 sm:border-r border-slate-200/70 min-w-0">
                <p className="text-[11px] text-slate-500">{t(lang, 'payerCount')}</p>
                <p className="text-sm sm:text-base font-bold text-slate-800 mt-0.5">
                  {fmtNum(stats.payers.length)}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    / {fmtNum(stats.totalPeople)}
                  </span>
                </p>
                <p className="text-[11px] text-[#1f6fb0] font-medium truncate">
                  {lang === 'bn' ? 'সাহিবে নেসাব' : 'Sahib-e-Nisab'}
                </p>
              </div>
              <div className="sm:pl-2 min-w-0">
                <p className="text-[11px] text-slate-500">{t(lang, 'activeStandard')}</p>
                <p className="text-sm sm:text-base font-bold text-slate-800 mt-0.5">
                  {rules.nisabStandard === 'silver'
                    ? lang === 'bn'
                      ? 'রূপা'
                      : 'Silver'
                    : lang === 'bn'
                    ? 'স্বর্ণ'
                    : 'Gold'}
                </p>
                <p className="text-[11px] text-slate-500">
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
                  <div key={asset.id} className="space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${asset.bg}`}
                        >
                          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                        <span className="text-xs font-semibold text-slate-700 truncate">
                          {asset.label}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-slate-800 shrink-0">
                        {lang === 'bn' ? toBengaliDigits(pctStr) : pctStr}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/75 overflow-hidden">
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
        <div className="glass-card p-5 sm:p-6 flex flex-col justify-between h-full">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-base font-semibold text-slate-800 truncate">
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
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-orange-100/90 text-[#b45d1a] shrink-0">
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
              label={t(lang, 'eligiblePercent')}
            />
            <div className="grid grid-cols-3 gap-3 sm:gap-4 flex-1 min-w-0">
              <div className="sm:pr-3 sm:border-r border-slate-200/70 min-w-0">
                <p className="text-[11px] text-slate-500">{t(lang, 'eligibleCount')}</p>
                <p className="text-sm sm:text-base font-bold text-slate-800 mt-0.5">
                  {fmtNum(stats.receivers.length)}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    / {fmtNum(stats.totalPeople)}
                  </span>
                </p>
                <p className="text-[11px] text-[#b45d1a] font-medium truncate">
                  {lang === 'bn' ? '৮ খাত (৯:৬০)' : '8 Asnaf (9:60)'}
                </p>
              </div>
              <div className="sm:px-3 sm:border-r border-slate-200/70 min-w-0">
                <p className="text-[11px] text-slate-500">{t(lang, 'distributedLabel')}</p>
                <p className="text-sm sm:text-base font-bold text-slate-800 mt-0.5 truncate">
                  {formatMoney(stats.totalDistributed, currency, prices, lang, { compact: true })}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {formatMoney(stats.totalDistributed, currency, prices, lang)}
                </p>
              </div>
              <div className="sm:pl-2 min-w-0">
                <p className="text-[11px] text-slate-500">{t(lang, 'pendingLabel')}</p>
                <p className="text-sm sm:text-base font-bold text-slate-800 mt-0.5 truncate">
                  {formatMoney(stats.pendingPool, currency, prices, lang, { compact: true })}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {formatMoney(stats.pendingPool, currency, prices, lang)}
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
                  <div key={cat.id} className="space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-orange-100 text-[#b45d1a] flex items-center justify-center shrink-0">
                          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                        <span className="text-xs font-semibold text-slate-700 truncate">
                          {cat.label}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-slate-800 shrink-0">
                        {lang === 'bn' ? toBengaliDigits(pctStr) : pctStr}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/75 overflow-hidden">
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
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-slate-800">
                {t(lang, 'chartCollected')}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'bn'
                  ? 'নিবন্ধিত যাকাতদাতাদের ক্রমবর্ধমান প্রদেয় যাকাত'
                  : 'Cumulative zakat due from active payers'}
              </p>
            </div>
            <select
              value={collectedRange}
              onChange={(e) => setCollectedRange(e.target.value as 'month' | 'year')}
              className="glass-pill rounded-xl px-3.5 min-h-[44px] sm:min-h-[34px] text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
              aria-label={
                lang === 'bn' ? 'যাকাত সংগ্রহের সময়সীমা' : 'Collected chart timeframe'
              }
            >
              <option value="month">{t(lang, 'periodMonth')}</option>
              <option value="year">{t(lang, 'periodYear')}</option>
            </select>
          </div>
          <div
            role="img"
            aria-label={t(lang, 'chartCollected')}
            className="h-56 w-full"
          >
            {!charts.collected.hasData ? (
              <div className="h-full rounded-2xl border border-dashed border-slate-300/70 bg-white/40 flex flex-col items-center justify-center text-center p-4">
                <BarChart3 className="w-7 h-7 text-slate-400 mb-2" aria-hidden="true" />
                <p className="text-xs font-medium text-slate-600">
                  {lang === 'bn'
                    ? 'কোনো যাকাতদাতার তথ্য নেই। ব্যক্তি তালিকা বা ক্যালকুলেটর থেকে যোগ করুন।'
                    : 'No payer data yet. Add payers in People or save from Calculator.'}
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={charts.collected.data}
                  margin={{ top: 8, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="zakatBlueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4A9FE0" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#4A9FE0" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(148,163,184,0.2)"
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={58}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(v) => formatShortNumber(Number(v), currencySymbol, lang)}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid rgba(255,255,255,0.9)',
                      backgroundColor: 'rgba(255,255,255,0.96)',
                      boxShadow: '0 8px 24px rgba(30,50,80,0.12)',
                      fontSize: '12px',
                    }}
                    formatter={(value: number) => [
                      lang === 'bn'
                        ? toBengaliDigits(`${currencySymbol}${value.toLocaleString('en-IN')}`)
                        : `${currencySymbol}${value.toLocaleString()}`,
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
            )}
          </div>
        </div>

        {/* Zakat Distributed Chart (Orange) */}
        <div className="glass-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-slate-800">
                {t(lang, 'chartDistributed')}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'bn'
                  ? '৮টি খাতে প্রকৃত বণ্টনকৃত যাকাতের প্রবণতা'
                  : 'Cumulative disbursements across 8 eligible categories'}
              </p>
            </div>
            <select
              value={distributedRange}
              onChange={(e) => setDistributedRange(e.target.value as 'month' | 'year')}
              className="glass-pill rounded-xl px-3.5 min-h-[44px] sm:min-h-[34px] text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
              aria-label={
                lang === 'bn' ? 'যাকাত বণ্টনের সময়সীমা' : 'Distributed chart timeframe'
              }
            >
              <option value="month">{t(lang, 'periodMonth')}</option>
              <option value="year">{t(lang, 'periodYear')}</option>
            </select>
          </div>
          <div
            role="img"
            aria-label={t(lang, 'chartDistributed')}
            className="h-56 w-full"
          >
            {!charts.distributed.hasData ? (
              <div className="h-full rounded-2xl border border-dashed border-slate-300/70 bg-white/40 flex flex-col items-center justify-center text-center p-4">
                <BarChart3 className="w-7 h-7 text-slate-400 mb-2" aria-hidden="true" />
                <p className="text-xs font-medium text-slate-600">
                  {lang === 'bn'
                    ? 'এখনো কোনো যাকাত বণ্টন রেকর্ড হয়নি। বণ্টন পাতা থেকে পেমেন্ট যোগ করুন।'
                    : 'No disbursements recorded yet. Record a payment on Distribution.'}
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={charts.distributed.data}
                  margin={{ top: 8, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="zakatOrangeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F0A060" stopOpacity={0.34} />
                      <stop offset="95%" stopColor="#F0A060" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(148,163,184,0.2)"
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={58}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(v) => formatShortNumber(Number(v), currencySymbol, lang)}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid rgba(255,255,255,0.9)',
                      backgroundColor: 'rgba(255,255,255,0.96)',
                      boxShadow: '0 8px 24px rgba(30,50,80,0.12)',
                      fontSize: '12px',
                    }}
                    formatter={(value: number) => [
                      lang === 'bn'
                        ? toBengaliDigits(`${currencySymbol}${value.toLocaleString('en-IN')}`)
                        : `${currencySymbol}${value.toLocaleString()}`,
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
            )}
          </div>
        </div>
      </div>

      {/* Quick Fiqh Overview Pill Strip */}
      <div className="glass-subcard px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-[#1f6fb0] shrink-0" aria-hidden="true" />
          <span>
            {lang === 'bn'
              ? `সক্রিয় মাজহাব: ${madhhabName} • যাকাত হার ২.৫%`
              : `Active Madhhab: ${madhhabName} • Zakat Rate 2.5%`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="text-[#1f6fb0] hover:underline font-semibold min-h-[44px] sm:min-h-[28px] inline-flex items-center cursor-pointer"
        >
          {lang === 'bn'
            ? 'মাজহাব ও যোগ্যতা নিয়ম কনফিগার করুন →'
            : 'Configure Madhhab & eligibility rules →'}
        </button>
      </div>
    </div>
  );
};
