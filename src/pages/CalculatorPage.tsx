import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  CalendarClock,
  CheckCircle2,
  Download,
  Info,
  RotateCcw,
  Sprout,
  UserPlus,
  XCircle,
} from 'lucide-react';
import type {
  CalculatorInput,
  Currency,
  EligibilityRules,
  GoldKarat,
  Language,
  NisabStandard,
  PersonRecord,
  PriceSettings,
} from '../types/zakat';
import { DEFAULT_CALCULATOR_INPUT } from '../data/seedData';
import { convertFromBDT, convertToBDT, CURRENCY_META, formatMoney } from '../utils/currency';
import { calculateZakatFromForm } from '../utils/zakatRules';
import { toBengaliDigits } from '../utils/hijri';
import { t } from '../i18n/translations';
import { WhyTooltip } from '../components/WhyTooltip';

interface CalculatorPageProps {
  input: CalculatorInput;
  onChange: (next: CalculatorInput) => void;
  prices: PriceSettings;
  rules: EligibilityRules;
  currency: Currency;
  lang: Language;
  onSaveToPeople: (person: PersonRecord) => void;
}

export const CalculatorPage: React.FC<CalculatorPageProps> = ({
  input,
  onChange,
  prices,
  rules,
  currency,
  lang,
  onSaveToPeople,
}) => {
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [showFutureModules, setShowFutureModules] = useState(false);

  const result = useMemo(
    () => calculateZakatFromForm(input, prices, rules, lang),
    [input, prices, rules, lang]
  );

  const symbol = CURRENCY_META[currency].symbol;

  // Helper for numeric money inputs: display in selected currency, store in canonical BDT
  const getDisplayAmount = (bdtVal: number) => {
    const val = convertFromBDT(bdtVal, currency, prices);
    return val === 0 ? '' : String(Number(val.toFixed(currency === 'BDT' ? 0 : 2)));
  };

  const setMoneyField = (field: keyof CalculatorInput, rawValue: string) => {
    const parsed = parseFloat(rawValue);
    const amountBDT = Number.isFinite(parsed) && parsed >= 0 ? convertToBDT(parsed, currency, prices) : 0;
    onChange({ ...input, [field]: amountBDT });
  };

  const handleSavePerson = () => {
    const name = input.personName.trim() || (lang === 'bn' ? 'ব্যক্তিগত হিসাব' : 'Self / Household Assessment');
    const newPerson: PersonRecord = {
      id: `p-${Date.now()}`,
      name,
      familySize: 4,
      monthlyIncome: 0,
      totalAssets: Math.round(result.grossAssets),
      debts: Math.round(result.totalDeductions),
      dependents: 2,
      isSayyidHashimi: false,
      isMuslim: input.isMuslim,
      isAdultSaneFree: input.isAdultSaneFree,
      relationToPayer: 'none',
      asnafCategory: result.netZakatableWealth < result.nisabThreshold ? 'fuqara' : 'none',
      hawlStartDate: input.hawlStartDate,
      occupation: lang === 'bn' ? 'ক্যালকুলেটর থেকে সংরক্ষিত' : 'Saved from Calculator',
      area: 'Bangladesh',
      notes: `Nisab: ${input.nisabStandard}, Gold: ${input.goldGrams}g (${input.goldKarat}K), Silver: ${input.silverGrams}g`,
      assetMix: {
        cash: result.cashTotal,
        goldSilver: result.goldValue + result.silverValue,
        businessGoods: input.businessInventory,
        investmentsReceivables: input.receivables + input.investments,
        other: input.otherAssets,
      },
    };
    onSaveToPeople(newPerson);
    setSavedToast(
      lang === 'bn'
        ? `"${name}" ব্যক্তি তালিকায় সংরক্ষিত হয়েছে!`
        : `"${name}" saved to People register!`
    );
    setTimeout(() => setSavedToast(null), 3500);
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF();
    const titleName = input.personName.trim() || 'Zakat Hishab Statement';
    doc.setFontSize(18);
    doc.setTextColor(30, 41, 59);
    doc.text('Zakat Hishab — Official Calculation Summary', 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(`Prepared for: ${titleName}`, 14, 28);
    doc.text(`Date: ${new Date().toLocaleDateString()} | Hijri: ${result.hawl?.completionHijriFormatted || 'N/A'}`, 14, 34);
    doc.text(`Currency: ${currency} | Nisab Standard: ${input.nisabStandard.toUpperCase()} (${input.nisabStandard === 'silver' ? '612.36g' : '87.48g'})`, 14, 40);

    doc.setDrawColor(203, 213, 225);
    doc.line(14, 44, 196, 44);

    let y = 52;
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Breakdown', 14, y);
    y += 8;

    doc.setFontSize(10);
    result.breakdownRows.forEach((row) => {
      const prefix = row.type === 'deduction' ? '- ' : '+ ';
      const formatted = formatMoney(row.amountBDT, currency, prices, 'en');
      doc.setTextColor(row.type === 'deduction' ? 190 : 51, row.type === 'deduction' ? 60 : 65, 85);
      doc.text(`${prefix}${row.labelEn}`, 14, y);
      doc.text(formatted, 195, y, { align: 'right' });
      y += 7;
    });

    y += 4;
    doc.line(14, y, 196, y);
    y += 8;

    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Gross Assets:', 14, y);
    doc.text(formatMoney(result.grossAssets, currency, prices, 'en'), 195, y, { align: 'right' });
    y += 7;

    doc.text('Deductible Liabilities:', 14, y);
    doc.text(formatMoney(result.totalDeductions, currency, prices, 'en'), 195, y, { align: 'right' });
    y += 7;

    doc.text('Net Zakatable Wealth:', 14, y);
    doc.text(formatMoney(result.netZakatableWealth, currency, prices, 'en'), 195, y, { align: 'right' });
    y += 7;

    doc.text('Nisab Threshold:', 14, y);
    doc.text(formatMoney(result.nisabThreshold, currency, prices, 'en'), 195, y, { align: 'right' });
    y += 10;

    doc.setFontSize(13);
    doc.setTextColor(result.isObligatory ? 37 : 100, result.isObligatory ? 99 : 116, result.isObligatory ? 235 : 139);
    doc.text(
      result.isObligatory
        ? `Zakat Payable (2.5%): ${formatMoney(result.zakatDue, currency, prices, 'en')}`
        : 'Status: Zakat is Not Obligatory',
      14,
      y
    );
    y += 8;

    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    const wrappedWhy = doc.splitTextToSize(`Rule Applied: ${result.whyEn}`, 180);
    doc.text(wrappedWhy, 14, y);
    y += wrappedWhy.length * 5 + 8;

    doc.text(
      'Disclaimer: This tool is an aid for calculation. Consult a qualified scholar for your specific situation.',
      14,
      y
    );

    doc.save(`zakat-hishab-${titleName.toLowerCase().replace(/\s+/g, '-')}.pdf`);
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800">{t(lang, 'calcTitle')}</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{t(lang, 'calcSubtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input.personName}
            onChange={(e) => onChange({ ...input, personName: e.target.value })}
            placeholder={lang === 'bn' ? 'ব্যক্তি বা পরিবারের নাম (ঐচ্ছিক)' : 'Name / Household (optional)'}
            className="glass-pill rounded-xl px-3.5 py-2 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4A9FE0]/50 w-56"
          />
          <button
            type="button"
            onClick={() => onChange(DEFAULT_CALCULATOR_INPUT)}
            className="glass-pill rounded-xl px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 cursor-pointer"
            title={lang === 'bn' ? 'রিসেট করুন' : 'Reset fields'}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {savedToast && (
        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/40 px-4 py-2.5 text-xs sm:text-sm font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* Main 2-Column Layout: Step-by-Step Form + Sticky Result Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Form Steps */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-5">
          {/* Step 1: Assets */}
          <div className="glass-card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-800">{t(lang, 'step1Assets')}</h2>
              <span className="text-xs font-medium text-[#4A9FE0] bg-sky-50 px-2.5 py-1 rounded-full">
                {formatMoney(result.grossAssets, currency, prices, lang)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <MoneyField
                label={t(lang, 'cashInHand')}
                symbol={symbol}
                value={getDisplayAmount(input.cashInHand)}
                onChange={(v) => setMoneyField('cashInHand', v)}
              />
              <MoneyField
                label={t(lang, 'bankBalance')}
                symbol={symbol}
                value={getDisplayAmount(input.bankBalance)}
                onChange={(v) => setMoneyField('bankBalance', v)}
              />

              {/* Gold grams + Karat */}
              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-amber-50/45 border border-amber-200/60 rounded-2xl p-3.5">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">{t(lang, 'goldGrams')}</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={input.goldGrams || ''}
                    onChange={(e) =>
                      onChange({ ...input, goldGrams: Math.max(0, parseFloat(e.target.value) || 0) })
                    }
                    placeholder="0"
                    className="mt-1 w-full rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">{t(lang, 'goldKarat')}</span>
                  <select
                    value={input.goldKarat}
                    onChange={(e) =>
                      onChange({ ...input, goldKarat: Number(e.target.value) as GoldKarat })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                  >
                    <option value={24}>24K (100%)</option>
                    <option value={22}>22K (91.7%)</option>
                    <option value={21}>21K (87.5%)</option>
                    <option value={18}>18K (75.0%)</option>
                  </select>
                </label>
                <div className="flex flex-col justify-center">
                  <span className="text-[11px] text-slate-500">
                    {lang === 'bn' ? 'স্বর্ণের মূল্য' : 'Computed Gold Value'}
                  </span>
                  <span className="text-sm font-semibold text-amber-800 mt-1">
                    {formatMoney(result.goldValue, currency, prices, lang)}
                  </span>
                </div>
              </div>

              {/* Silver grams */}
              <label className="block">
                <span className="text-xs font-medium text-slate-600">
                  {t(lang, 'silverGrams')} ({formatMoney(result.silverValue, currency, prices, lang)})
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={input.silverGrams || ''}
                  onChange={(e) =>
                    onChange({ ...input, silverGrams: Math.max(0, parseFloat(e.target.value) || 0) })
                  }
                  placeholder="0"
                  className="mt-1 w-full rounded-xl border border-slate-200/80 bg-white/85 px-3 py-2 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#4A9FE0]/50"
                />
              </label>

              <MoneyField
                label={t(lang, 'businessInventory')}
                symbol={symbol}
                value={getDisplayAmount(input.businessInventory)}
                onChange={(v) => setMoneyField('businessInventory', v)}
              />
              <MoneyField
                label={t(lang, 'receivables')}
                symbol={symbol}
                value={getDisplayAmount(input.receivables)}
                onChange={(v) => setMoneyField('receivables', v)}
              />
              <MoneyField
                label={t(lang, 'investments')}
                symbol={symbol}
                value={getDisplayAmount(input.investments)}
                onChange={(v) => setMoneyField('investments', v)}
              />
              <MoneyField
                label={t(lang, 'otherAssets')}
                symbol={symbol}
                value={getDisplayAmount(input.otherAssets)}
                onChange={(v) => setMoneyField('otherAssets', v)}
              />
            </div>
          </div>

          {/* Step 2: Deductions */}
          <div className="glass-card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-800">{t(lang, 'step2Deductions')}</h2>
                <WhyTooltip
                  lang={lang}
                  text={
                    lang === 'bn'
                      ? 'তৎক্ষণাৎ পরিশোধযোগ্য ঋণ, বকেয়া বিল ও চলতি বছরের কিস্তি মোট সম্পদ থেকে বাদ দেওয়া হয়।'
                      : 'Short-term debts, bills due, and loan installments due within the current year reduce your zakatable net wealth.'
                  }
                />
              </div>
              <span className="text-xs font-medium text-[#c9722c] bg-orange-50 px-2.5 py-1 rounded-full">
                - {formatMoney(result.totalDeductions, currency, prices, lang)}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <MoneyField
                label={t(lang, 'immediateDebts')}
                symbol={symbol}
                value={getDisplayAmount(input.immediateDebts)}
                onChange={(v) => setMoneyField('immediateDebts', v)}
              />
              <MoneyField
                label={t(lang, 'billsDue')}
                symbol={symbol}
                value={getDisplayAmount(input.billsDue)}
                onChange={(v) => setMoneyField('billsDue', v)}
              />
              <MoneyField
                label={t(lang, 'loansDueThisYear')}
                symbol={symbol}
                value={getDisplayAmount(input.loansDueThisYear)}
                onChange={(v) => setMoneyField('loansDueThisYear', v)}
              />
            </div>
          </div>

          {/* Step 3: Nisab & Hawl Check */}
          <div className="glass-card p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-800">{t(lang, 'step3NisabHawl')}</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="text-xs font-medium text-slate-600 block mb-1.5">
                  {t(lang, 'chooseNisab')}
                </span>
                <div className="space-y-2">
                  {(['silver', 'gold'] as NisabStandard[]).map((std) => (
                    <label
                      key={std}
                      className={`flex items-center justify-between rounded-xl border p-3 cursor-pointer transition-all ${
                        input.nisabStandard === std
                          ? 'border-[#4A9FE0] bg-sky-50/70'
                          : 'border-slate-200/80 bg-white/60 hover:bg-white/90'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="nisabStandard"
                          checked={input.nisabStandard === std}
                          onChange={() => onChange({ ...input, nisabStandard: std })}
                          className="accent-[#4A9FE0]"
                        />
                        <span className="text-xs sm:text-sm font-medium text-slate-700">
                          {std === 'silver' ? t(lang, 'silverStandardLabel') : t(lang, 'goldStandardLabel')}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-[#4A9FE0]" />
                    {t(lang, 'hawlStartLabel')}
                  </span>
                  <input
                    type="date"
                    value={input.hawlStartDate}
                    onChange={(e) => onChange({ ...input, hawlStartDate: e.target.value })}
                    className="mt-1.5 w-full rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#4A9FE0]/50"
                  />
                </label>

                {result.hawl && (
                  <div className="glass-subcard p-3 text-xs space-y-1">
                    <div className="flex justify-between text-slate-600">
                      <span>{lang === 'bn' ? 'শুরু (হিজরি):' : 'Start (Hijri):'}</span>
                      <span className="font-semibold text-slate-800">
                        {result.hawl.startHijriFormatted}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>{lang === 'bn' ? 'পূর্ণতা (হিজরি):' : 'Hawl Completes:'}</span>
                      <span className="font-semibold text-slate-800">
                        {result.hawl.completionHijriFormatted}
                      </span>
                    </div>
                    <div className="flex justify-between items-center pt-1">
                      <span className="text-slate-500">{lang === 'bn' ? 'অবস্থা:' : 'Status:'}</span>
                      <span
                        className={`font-semibold ${
                          result.hawl.isComplete ? 'text-emerald-600' : 'text-[#c9722c]'
                        }`}
                      >
                        {result.hawl.isComplete
                          ? lang === 'bn'
                            ? '১ চান্দ্র বছর পূর্ণ'
                            : '1 Lunar Year Complete'
                          : lang === 'bn'
                          ? `${toBengaliDigits(result.hawl.daysRemaining)} দিন বাকি`
                          : `${result.hawl.daysRemaining} days remaining`}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={input.isMuslim}
                      onChange={(e) => onChange({ ...input, isMuslim: e.target.checked })}
                      className="rounded accent-[#4A9FE0]"
                    />
                    <span>{t(lang, 'isMuslimLabel')}</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={input.isAdultSaneFree}
                      onChange={(e) => onChange({ ...input, isAdultSaneFree: e.target.checked })}
                      className="rounded accent-[#4A9FE0]"
                    />
                    <span>{t(lang, 'isAdultSaneLabel')}</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Step 4: Optional Separate Modules (Ushr & Livestock Note) */}
          <div className="glass-card p-5">
            <button
              type="button"
              onClick={() => setShowFutureModules((v) => !v)}
              className="w-full flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Sprout className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-slate-800">{t(lang, 'step4Optional')}</h3>
                  <p className="text-[11px] text-slate-500">
                    {lang === 'bn'
                      ? 'কৃষিজ ফসল (উশর ১০%/৫%) এবং গবাদিপশুর যাকাত ভিন্ন নিয়মে হিসাব হয়'
                      : 'Agricultural produce (10% / 5% Ushr) & livestock follow separate fiqh schedules'}
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#4A9FE0]">
                {showFutureModules ? (lang === 'bn' ? 'বন্ধ' : 'Hide') : lang === 'bn' ? 'দেখুন' : 'Preview'}
              </span>
            </button>

            {showFutureModules && (
              <div className="mt-4 pt-4 border-t border-slate-200/60 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="glass-subcard p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-700">
                    {lang === 'bn' ? 'উশর (কৃষি ফসল প্রিভিউ)' : 'Ushr (Agricultural Produce Preview)'}
                  </p>
                  <MoneyField
                    label={lang === 'bn' ? 'মোট ফসলের মূল্য' : 'Harvest Gross Value'}
                    symbol={symbol}
                    value={getDisplayAmount(input.ushrProduceValue)}
                    onChange={(v) => setMoneyField('ushrProduceValue', v)}
                  />
                  <div className="flex gap-3 text-xs">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={input.ushrIrrigation === 'natural'}
                        onChange={() => onChange({ ...input, ushrIrrigation: 'natural' })}
                        className="accent-emerald-600"
                      />
                      <span>{lang === 'bn' ? 'প্রাকৃতিক/বৃষ্টি (১০%)' : 'Rain-fed (10%)'}</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={input.ushrIrrigation === 'artificial'}
                        onChange={() => onChange({ ...input, ushrIrrigation: 'artificial' })}
                        className="accent-emerald-600"
                      />
                      <span>{lang === 'bn' ? 'সেচকৃত (৫%)' : 'Irrigated (5%)'}</span>
                    </label>
                  </div>
                  <p className="text-xs font-semibold text-emerald-700">
                    {lang === 'bn' ? 'আনুমানিক উশর: ' : 'Estimated Ushr: '}
                    {formatMoney(result.ushrPreview, currency, prices, lang)}
                  </p>
                </div>

                <div className="glass-subcard p-3.5 flex flex-col justify-between text-xs text-slate-600">
                  <div>
                    <p className="font-semibold text-slate-700 mb-1">
                      {lang === 'bn' ? 'গবাদিপশুর যাকাত (ভবিষ্যৎ মডিউল)' : 'Livestock Nisab (Upcoming Module)'}
                    </p>
                    <p className="leading-relaxed">
                      {lang === 'bn'
                        ? 'চারণভূমিতে পালিত গরু/মহিষ (৩০+), ছাগল/ভেড়া (৪০+) এবং উটের (৫+) জন্য আলাদা নির্ধারিত সংখ্যা-ভিত্তিক যাকাত প্রযোজ্য।'
                        : 'Free-grazing livestock follow fixed animal-count brackets (e.g., 5+ camels, 30+ cattle, 40+ sheep/goats) rather than 2.5% cash valuation.'}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 mt-2">
                    <Info className="w-3.5 h-3.5" />
                    {lang === 'bn' ? '২.৫% সম্পদ মোট থেকে আলাদা রাখা হয়েছে' : 'Kept separate from 2.5% wealth total'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Live Result Card */}
        <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-6 space-y-5">
          <div className="glass-card p-5 sm:p-6 space-y-5">
            {/* Status Banner */}
            <div
              className={`rounded-2xl p-4 border ${
                result.isObligatory
                  ? 'bg-[#4A9FE0]/12 border-[#4A9FE0]/30'
                  : 'bg-slate-100/80 border-slate-200/80'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {result.isObligatory ? (
                    <CheckCircle2 className="w-6 h-6 text-[#4A9FE0] shrink-0" />
                  ) : (
                    <XCircle className="w-6 h-6 text-slate-400 shrink-0" />
                  )}
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-800">
                      {result.isObligatory
                        ? t(lang, 'obligatoryTitle')
                        : t(lang, 'notObligatoryTitle')}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {lang === 'bn'
                        ? `নেসাব: ${input.nisabStandard === 'silver' ? 'রূপা' : 'স্বর্ণ'}`
                        : `Standard: ${input.nisabStandard === 'silver' ? 'Silver (612.36g)' : 'Gold (87.48g)'}`}
                    </p>
                  </div>
                </div>
                <WhyTooltip lang={lang} align="right" text={lang === 'bn' ? result.whyBn : result.whyEn} />
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200/60">
                <p className="text-xs text-slate-500">{t(lang, 'zakatPayableLabel')}</p>
                <p className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5 tracking-tight">
                  {formatMoney(result.zakatDue, currency, prices, lang)}
                </p>
              </div>
            </div>

            {/* Net Wealth vs Nisab Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">{t(lang, 'netWealthVsNisab')}</span>
                <span className="font-semibold text-slate-800">
                  {lang === 'bn'
                    ? `${toBengaliDigits(result.nisabRatioPercent)}%`
                    : `${result.nisabRatioPercent}%`}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    result.meetsNisab ? 'bg-[#4A9FE0]' : 'bg-[#F0A060]'
                  }`}
                  style={{ width: `${Math.min(100, result.nisabRatioPercent)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>
                  {lang === 'bn' ? 'নিট সম্পদ: ' : 'Net: '}
                  <strong className="text-slate-700">
                    {formatMoney(result.netZakatableWealth, currency, prices, lang)}
                  </strong>
                </span>
                <span>
                  {lang === 'bn' ? 'নেসাব: ' : 'Nisab: '}
                  <strong className="text-slate-700">
                    {formatMoney(result.nisabThreshold, currency, prices, lang)}
                  </strong>
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleSavePerson}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4A9FE0] hover:bg-sky-600 text-white text-xs sm:text-sm font-semibold py-2.5 px-3 shadow-sm transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{t(lang, 'saveToPeople')}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/90 hover:bg-white text-slate-700 border border-slate-200/90 text-xs sm:text-sm font-semibold py-2.5 px-3 shadow-sm transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#F0A060]" />
                <span>{t(lang, 'downloadPdf')}</span>
              </button>
            </div>

            {/* Breakdown Table */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                {t(lang, 'breakdownTitle')}
              </h4>
              <div className="divide-y divide-slate-200/60 text-xs">
                {result.breakdownRows.map((row, idx) => (
                  <div key={idx} className="py-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`truncate ${
                          row.type === 'deduction' ? 'text-[#c9722c]' : 'text-slate-700'
                        }`}
                      >
                        {row.type === 'deduction' ? '− ' : ''}
                        {lang === 'bn' ? row.labelBn : row.labelEn}
                      </span>
                      <WhyTooltip
                        lang={lang}
                        align="left"
                        text={lang === 'bn' ? row.ruleBn : row.ruleEn}
                      />
                    </div>
                    <span
                      className={`font-semibold shrink-0 ${
                        row.type === 'deduction' ? 'text-[#c9722c]' : 'text-slate-800'
                      }`}
                    >
                      {formatMoney(row.amountBDT, currency, prices, lang)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface MoneyFieldProps {
  label: string;
  symbol: string;
  value: string;
  onChange: (val: string) => void;
}

const MoneyField: React.FC<MoneyFieldProps> = ({ label, symbol, value, onChange }) => (
  <label className="block">
    <span className="text-xs font-medium text-slate-600">{label}</span>
    <div className="relative mt-1">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
        {symbol}
      </span>
      <input
        type="number"
        min="0"
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="0"
        className="w-full rounded-xl border border-slate-200/80 bg-white/85 pl-7 pr-3 py-2 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#4A9FE0]/50"
      />
    </div>
  </label>
);
