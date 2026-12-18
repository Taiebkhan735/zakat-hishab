import React, { useState } from 'react';
import { Database, KeyRound, RefreshCw, Scale, ShieldAlert, Trash2 } from 'lucide-react';
import { CURRENCY_META, MADHHAB_DETAILS, MAX_MONETARY_INPUT } from '../constants/zakat';
import type {
  Currency,
  EligibilityRules,
  Language,
  Madhhab,
  NisabStandard,
  PriceSettings,
} from '../types/zakat';
import { convertFromBDT, convertToBDT } from '../utils/currency';
import { t } from '../i18n/translations';

interface SettingsPageProps {
  rules: EligibilityRules;
  onUpdateRules: (next: EligibilityRules) => void;
  prices: PriceSettings;
  onUpdatePrices: (next: PriceSettings) => void;
  currency: Currency;
  lang: Language;
  hasSampleData: boolean;
  onClearSampleData: () => void;
  onRestoreSampleData: () => void;
  onFetchLivePrices: () => Promise<void>;
  fetchingPrices: boolean;
  priceStatusMsg: string | null;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  rules,
  onUpdateRules,
  prices,
  onUpdatePrices,
  currency,
  lang,
  hasSampleData,
  onClearSampleData,
  onRestoreSampleData,
  onFetchLivePrices,
  fetchingPrices,
  priceStatusMsg,
}) => {
  const [priceError, setPriceError] = useState<string | null>(null);

  const handleMadhhabChange = (madhhab: Madhhab) => {
    const preset = MADHHAB_DETAILS[madhhab];
    onUpdateRules({
      ...rules,
      madhhab,
      nisabStandard: preset.defaultNisab,
      allowNonMuslimRecipients: preset.defaultAllowNonMuslim,
      allowSayyidRecipients: preset.defaultAllowSayyid,
    });
  };

  const symbol = CURRENCY_META[currency].symbol;

  const updatePositivePrice = (field: 'goldPricePerGramBDT' | 'silverPricePerGramBDT', raw: string) => {
    const val = Number(raw);
    if (!Number.isFinite(val) || val <= 0) {
      setPriceError(
        lang === 'bn' ? 'দর অবশ্যই ০-এর বেশি হতে হবে।' : 'Metal price must be greater than 0.'
      );
      return;
    }
    const bdt = Math.round(convertToBDT(val, currency, prices));
    if (bdt > MAX_MONETARY_INPUT) {
      setPriceError(lang === 'bn' ? 'দর সীমার চেয়ে বেশি।' : 'Price exceeds maximum limit.');
      return;
    }
    setPriceError(null);
    onUpdatePrices({
      ...prices,
      [field]: Math.max(1, bdt),
      lastUpdated: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">
          {lang === 'bn' ? 'যাকাত বিধান ও অ্যাপ সেটিংস' : 'Fiqh Rules & Application Settings'}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          {lang === 'bn'
            ? 'মাজহাব নির্বাচন, অযোগ্যতার শর্তাবলী এবং স্বর্ণ-রূপার মূল্য কনফিগার করুন'
            : 'Configure Madhhab defaults, recipient eligibility flags, metal prices & exchange rates'}
        </p>
      </div>

      {/* Madhhab Selector */}
      <div className="glass-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Scale className="w-5 h-5 text-[#1f6fb0]" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-800">
            {lang === 'bn' ? 'মাজহাব নির্বাচন' : 'Madhhab (School of Fiqh)'}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(Object.keys(MADHHAB_DETAILS) as Madhhab[]).map((key) => {
            const info = MADHHAB_DETAILS[key];
            const active = rules.madhhab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleMadhhabChange(key)}
                aria-pressed={active}
                className={`text-left rounded-2xl border p-4 min-h-[44px] transition-all cursor-pointer ${
                  active
                    ? 'border-[#4A9FE0] bg-sky-50/80 shadow-sm'
                    : 'border-slate-200/80 bg-white/60 hover:bg-white/90'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-800">
                    {lang === 'bn' ? info.labelBn : info.labelEn}
                  </span>
                  {active && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#4A9FE0] text-white shrink-0">
                      {lang === 'bn' ? 'সক্রিয়' : 'Active'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  {lang === 'bn' ? info.summaryBn : info.summaryEn}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Configurable Eligibility Flags */}
      <div className="glass-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-[#b45d1a]" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-800">
            {lang === 'bn' ? 'যাকাতদাতা ও গ্রহীতার শর্তাবলী' : 'Eligibility & Disqualification Rules'}
          </h2>
        </div>

        <div className="space-y-3">
          {/* Nisab Standard */}
          <div className="glass-subcard p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                {lang === 'bn' ? 'ডিফল্ট নেসাব মানদণ্ড' : 'Default Nisab Standard'}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'bn'
                  ? 'হানাফি ও বাংলাদেশে রূপার নেসাব (৬১২.৩৬ গ্রাম) দরিদ্রদের জন্য অধিক কল্যাণকর।'
                  : 'Silver (612.36g) is standard in Bangladesh/Hanafi fiqh; Gold (87.48g) is used in some regions.'}
              </p>
            </div>
            <select
              value={rules.nisabStandard}
              aria-label={lang === 'bn' ? 'ডিফল্ট নেসাব মানদণ্ড' : 'Default Nisab Standard'}
              onChange={(e) =>
                onUpdateRules({ ...rules, nisabStandard: e.target.value as NisabStandard })
              }
              className="rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[38px] text-xs font-semibold text-slate-800"
            >
              <option value="silver">
                {lang === 'bn' ? 'রূপা (৬১২.৩৬ গ্রাম)' : 'Silver (612.36g)'}
              </option>
              <option value="gold">{lang === 'bn' ? 'স্বর্ণ (৮৭.৪৮ গ্রাম)' : 'Gold (87.48g)'}</option>
            </select>
          </div>

          <RuleToggle
            title={
              lang === 'bn'
                ? 'যাকাতের জন্য ১ চান্দ্র বছর (হাওল) পূর্ণ হওয়া বাধ্যতামূলক'
                : 'Require 1 Lunar Year (Hawl) for Zakat Obligation'
            }
            description={
              lang === 'bn'
                ? 'নেসাব পরিমাণ সম্পদ পূর্ণ ১ হিজরি বছর মালিকানায় থাকলে যাকাত ফরজ হয়।'
                : 'Wealth must remain above Nisab for one full Hijri year before Zakat becomes due.'
            }
            badge={lang === 'bn' ? 'সর্বসম্মত বিধান' : 'Consensus Rule'}
            checked={rules.requireHawlForGiving}
            onChange={(checked) => onUpdateRules({ ...rules, requireHawlForGiving: checked })}
          />

          <RuleToggle
            title={
              lang === 'bn'
                ? 'নিকটাত্মীয়কে (পিতামাতা, সন্তান, স্বামী/স্ত্রী) যাকাত প্রদান নিষিদ্ধ'
                : 'Exclude Immediate Family (Parents, Grandparents, Children, Spouse)'
            }
            description={
              lang === 'bn'
                ? 'নিজের ঊর্ধ্বতন, অধস্তন এবং স্বামী/স্ত্রীকে ফরজ যাকাত দেওয়া যায় না; তবে ভাই-বোন বা অন্যান্য আত্মীয়কে দেওয়া যায়।'
                : 'Direct ascendants, descendants, and spouses cannot receive obligatory Zakat. Extended relatives in need are eligible.'
            }
            badge={lang === 'bn' ? 'সর্বসম্মত বিধান' : 'Consensus Rule'}
            checked={rules.excludeImmediateFamily}
            onChange={(checked) => onUpdateRules({ ...rules, excludeImmediateFamily: checked })}
          />

          <RuleToggle
            title={
              lang === 'bn'
                ? 'বনু হাশিম / সৈয়দ বংশীয়দের যাকাত গ্রহণের অনুমতি দিন'
                : 'Allow Banu Hashim / Sayyid Recipients'
            }
            description={
              lang === 'bn'
                ? 'ধ্রুপদী চার মাজহাব অনুযায়ী নবী পরিবারের (বনু হাশিম) জন্য যাকাত গ্রহণ নিষিদ্ধ (সদকা বৈধ)। কিছু সমসাময়িক ফতোয়ায় বায়তুল মাল না থাকলে ভিন্ন মত রয়েছে।'
                : 'Classical consensus bars Banu Hashim / Sayyid from Zakat (Sadaqah is valid). Some contemporary scholars allow exceptions when no state treasury exists.'
            }
            badge={lang === 'bn' ? 'মাজহাব-নির্ভর বিধান' : 'Madhhab-dependent rule'}
            badgeWarn
            checked={rules.allowSayyidRecipients}
            onChange={(checked) => onUpdateRules({ ...rules, allowSayyidRecipients: checked })}
          />

          <RuleToggle
            title={
              lang === 'bn'
                ? 'অমুসলিম গ্রহীতাদের যাকাত গ্রহণের অনুমতি দিন'
                : 'Allow Non-Muslim Recipients'
            }
            description={
              lang === 'bn'
                ? 'অধিকাংশ ফতোয়া অনুযায়ী ফরজ যাকাত কেবল মুসলিমদের জন্য; তবে কিছু মালিকি/হাম্বলি ও সমসাময়িক আলেম মুয়াল্লাফাতুল কুলুব খাতে শর্তসাপেক্ষ অনুমতি দেন।'
                : 'Majority opinion restricts Zakat to Muslims (general charity is encouraged for all). Some scholars permit conditional aid under Muallafatul Qulub.'
            }
            badge={lang === 'bn' ? 'মাজহাব-নির্ভর বিধান' : 'Madhhab-dependent rule'}
            badgeWarn
            checked={rules.allowNonMuslimRecipients}
            onChange={(checked) => onUpdateRules({ ...rules, allowNonMuslimRecipients: checked })}
          />
        </div>
      </div>

      {/* Metal Prices & Optional API Key */}
      <div className="glass-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#1f6fb0]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-800">
              {lang === 'bn'
                ? 'স্বর্ণ-রূপা দর, মুদ্রা হার ও লাইভ API'
                : 'Metal Rates, FX & Optional Live API'}
            </h2>
          </div>
          {prices.metalsApiKey && (
            <button
              type="button"
              onClick={onFetchLivePrices}
              disabled={fetchingPrices}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4A9FE0] text-white px-3.5 min-h-[44px] sm:min-h-[36px] text-xs font-semibold hover:bg-sky-600 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${fetchingPrices ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{t(lang, 'fetchLive')}</span>
            </button>
          )}
        </div>

        {priceStatusMsg && (
          <p className="text-xs font-medium text-sky-800 bg-sky-50 px-3 py-2 rounded-xl">
            {priceStatusMsg}
          </p>
        )}
        {priceError && (
          <p role="alert" className="text-xs font-medium text-rose-700 bg-rose-50 px-3 py-2 rounded-xl">
            {priceError}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs sm:text-sm">
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              {t(lang, 'goldPerGram')} ({symbol})
            </span>
            <input
              type="number"
              min="1"
              step="any"
              value={Number(
                convertFromBDT(prices.goldPricePerGramBDT, currency, prices).toFixed(
                  currency === 'BDT' ? 0 : 2
                )
              )}
              onChange={(e) => updatePositivePrice('goldPricePerGramBDT', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              {t(lang, 'silverPerGram')} ({symbol})
            </span>
            <input
              type="number"
              min="1"
              step="any"
              value={Number(
                convertFromBDT(prices.silverPricePerGramBDT, currency, prices).toFixed(
                  currency === 'BDT' ? 0 : 2
                )
              )}
              onChange={(e) => updatePositivePrice('silverPricePerGramBDT', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              {lang === 'bn' ? '১ মার্কিন ডলার = টাকা (৳)' : '1 USD = BDT (৳)'}
            </span>
            <input
              type="number"
              min="1"
              step="0.1"
              value={prices.usdToBdt}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v > 0) onUpdatePrices({ ...prices, usdToBdt: v });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              {lang === 'bn' ? '১ সৌদি রিয়াল = টাকা (৳)' : '1 SAR = BDT (৳)'}
            </span>
            <input
              type="number"
              min="1"
              step="0.1"
              value={prices.sarToBdt}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v > 0) onUpdatePrices({ ...prices, sarToBdt: v });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px]"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-slate-600">
            {lang === 'bn'
              ? 'ঐচ্ছিক Metals.dev API কী (লাইভ স্বর্ণ/রূপা মূল্যের জন্য)'
              : 'Optional Metals.dev API Key (enables live XAU/XAG spot price fetching)'}
          </span>
          <input
            type="password"
            value={prices.metalsApiKey}
            onChange={(e) => onUpdatePrices({ ...prices, metalsApiKey: e.target.value.trim() })}
            placeholder={
              lang === 'bn'
                ? 'api.metals.dev কী (ঐচ্ছিক — অফলাইনে ম্যানুয়াল দর কাজ করে)'
                : 'api.metals.dev key (optional — manual input works offline)'
            }
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 min-h-[44px] sm:min-h-[40px] text-xs sm:text-sm"
          />
        </label>
      </div>

      {/* Data Management */}
      <div className="glass-card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Database className="w-5 h-5 text-slate-500 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-slate-800">
              {lang === 'bn' ? 'নমুনা ও লোকাল স্টোরেজ ডেটা' : 'Sample & LocalStorage Data'}
            </p>
            <p className="text-xs text-slate-500">
              {lang === 'bn'
                ? 'সকল তথ্য আপনার ব্রাউজারের localStorage-এ সংরক্ষিত থাকে।'
                : 'All records are stored privately in your browser localStorage.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          {hasSampleData ? (
            <button
              type="button"
              onClick={onClearSampleData}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 px-4 min-h-[44px] text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'clearSample')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRestoreSampleData}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 px-4 min-h-[44px] text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'restoreSample')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface RuleToggleProps {
  title: string;
  description: string;
  badge: string;
  badgeWarn?: boolean;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const RuleToggle: React.FC<RuleToggleProps> = ({
  title,
  description,
  badge,
  badgeWarn,
  checked,
  onChange,
}) => (
  <label className="glass-subcard p-4 flex items-start justify-between gap-4 cursor-pointer min-h-[44px]">
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-slate-800">{title}</span>
        <span
          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
            badgeWarn ? 'bg-amber-100 text-amber-900' : 'bg-sky-100 text-sky-900'
          }`}
        >
          {badge}
        </span>
      </div>
      <p className="text-xs text-slate-600 leading-relaxed">{description}</p>
    </div>
    <span className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -m-2 shrink-0">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-[#4A9FE0]"
      />
    </span>
  </label>
);
