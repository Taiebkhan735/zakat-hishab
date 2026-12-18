import React, { useState } from 'react';
import { Calendar, Coins, Edit3, RefreshCw, Check, X } from 'lucide-react';
import { MAX_MONETARY_INPUT } from '../constants/zakat';
import type { Currency, Language, PriceSettings, TabKey } from '../types/zakat';
import { convertFromBDT, convertToBDT, formatMoney } from '../utils/currency';
import { computeNisabValueBDT } from '../utils/zakatRules';
import { getDhakaTodayNoon, getHijriParts, toBengaliDigits } from '../utils/hijri';
import { t } from '../i18n/translations';
import { WhyTooltip } from './WhyTooltip';

interface HeaderStripProps {
  prices: PriceSettings;
  onUpdatePrices: (next: PriceSettings) => void;
  currency: Currency;
  lang: Language;
  onNavigate: (tab: TabKey) => void;
  onFetchLivePrices: () => Promise<void>;
  fetchingPrices: boolean;
  priceStatusMsg: string | null;
}

export const HeaderStrip: React.FC<HeaderStripProps> = ({
  prices,
  onUpdatePrices,
  currency,
  lang,
  onNavigate,
  onFetchLivePrices,
  fetchingPrices,
  priceStatusMsg,
}) => {
  const [editing, setEditing] = useState(false);
  const [goldInput, setGoldInput] = useState('');
  const [silverInput, setSilverInput] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const hijriToday = getHijriParts(getDhakaTodayNoon(), lang);
  const silverNisabBDT = computeNisabValueBDT(prices, 'silver');
  const goldNisabBDT = computeNisabValueBDT(prices, 'gold');

  const formatTimestamp = (iso: string) => {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '—';
    const raw = dt.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
      timeZone: 'Asia/Dhaka',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    if (lang === 'bn') {
      return toBengaliDigits(raw.replace('AM', 'পূর্বাহ্ণ').replace('PM', 'অপরাহ্ণ'));
    }
    return raw;
  };

  const openEditor = () => {
    setGoldInput(
      convertFromBDT(prices.goldPricePerGramBDT, currency, prices).toFixed(currency === 'BDT' ? 0 : 2)
    );
    setSilverInput(
      convertFromBDT(prices.silverPricePerGramBDT, currency, prices).toFixed(currency === 'BDT' ? 0 : 2)
    );
    setEditError(null);
    setEditing(true);
  };

  const savePrices = () => {
    const goldVal = parseFloat(goldInput);
    const silverVal = parseFloat(silverInput);
    if (!Number.isFinite(goldVal) || goldVal <= 0 || !Number.isFinite(silverVal) || silverVal <= 0) {
      setEditError(
        lang === 'bn'
          ? 'স্বর্ণ ও রূপার দর ০-এর বেশি হতে হবে।'
          : 'Gold and silver prices must be greater than 0.'
      );
      return;
    }
    const goldBDT = Math.round(convertToBDT(goldVal, currency, prices));
    const silverBDT = Math.round(convertToBDT(silverVal, currency, prices));
    if (goldBDT > MAX_MONETARY_INPUT || silverBDT > MAX_MONETARY_INPUT) {
      setEditError(
        lang === 'bn' ? 'দর অনুমোদিত সীমার চেয়ে বেশি।' : 'Entered price exceeds maximum limit.'
      );
      return;
    }
    onUpdatePrices({
      ...prices,
      goldPricePerGramBDT: goldBDT,
      silverPricePerGramBDT: silverBDT,
      lastUpdated: new Date().toISOString(),
    });
    setEditError(null);
    setEditing(false);
  };

  return (
    <section className="glass-card px-4 py-4 sm:px-6 sm:py-4">
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        {/* Left badge */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-orange-400 flex items-center justify-center shadow-sm text-white shrink-0">
            <Coins className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-800 text-sm sm:text-base">
                {lang === 'bn' ? 'নিসাব ও বাজার দর' : 'Nisab & Metal Rates'}
              </span>
              <button
                type="button"
                onClick={openEditor}
                className="inline-flex items-center justify-center gap-1 rounded-full bg-slate-100 hover:bg-slate-200/80 px-3 py-1 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[28px] text-[11px] font-medium text-slate-700 transition-colors cursor-pointer"
                aria-label={t(lang, 'editPrices')}
              >
                <Edit3 className="w-3 h-3" aria-hidden="true" />
                <span>{lang === 'bn' ? 'সম্পাদনা' : 'Edit'}</span>
              </button>
              {prices.metalsApiKey && (
                <button
                  type="button"
                  onClick={onFetchLivePrices}
                  disabled={fetchingPrices}
                  className="inline-flex items-center justify-center gap-1 rounded-full bg-sky-50 hover:bg-sky-100 px-3 py-1 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[28px] text-[11px] font-medium text-sky-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${fetchingPrices ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{t(lang, 'fetchLive')}</span>
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t(lang, 'lastUpdated')}: {formatTimestamp(prices.lastUpdated)}
              {priceStatusMsg && (
                <span className="ml-2 text-sky-700 font-medium">{priceStatusMsg}</span>
              )}
            </p>
          </div>
        </div>

        {/* Center Metrics Row */}
        {editing ? (
          <div className="flex flex-col gap-2 bg-white/75 rounded-2xl p-3 border border-slate-200/80 flex-1 max-w-xl">
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col text-[11px] text-slate-600 font-medium">
                <span>
                  {t(lang, 'goldPerGram')} ({currency})
                </span>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={goldInput}
                  onChange={(e) => setGoldInput(e.target.value)}
                  className="mt-1 w-32 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-semibold text-slate-800"
                />
              </label>
              <label className="flex flex-col text-[11px] text-slate-600 font-medium">
                <span>
                  {t(lang, 'silverPerGram')} ({currency})
                </span>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={silverInput}
                  onChange={(e) => setSilverInput(e.target.value)}
                  className="mt-1 w-32 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-semibold text-slate-800"
                />
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={savePrices}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#4A9FE0] text-white px-3.5 min-h-[40px] text-xs font-semibold hover:bg-sky-600 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  {lang === 'bn' ? 'সংরক্ষণ' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditError(null);
                    setEditing(false);
                  }}
                  aria-label={lang === 'bn' ? 'সম্পাদনা বাতিল করুন' : 'Cancel price edit'}
                  className="inline-flex items-center justify-center rounded-lg bg-slate-100 text-slate-600 min-w-[40px] min-h-[40px] hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            {editError && <p className="text-xs font-medium text-rose-600">{editError}</p>}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-nowrap lg:items-center lg:justify-between gap-x-3 xl:gap-x-4 gap-y-3 flex-1 min-w-0">
            <div className="shrink-0">
              <p className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                {t(lang, 'goldPerGram')}
              </p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5 whitespace-nowrap">
                {formatMoney(prices.goldPricePerGramBDT, currency, prices, lang)}
              </p>
            </div>
            <div className="shrink-0">
              <p className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                {t(lang, 'silverPerGram')}
              </p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5 whitespace-nowrap">
                {formatMoney(prices.silverPricePerGramBDT, currency, prices, lang)}
              </p>
            </div>
            <div className="shrink-0">
              <p className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                {t(lang, 'nisabSilver')}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5 flex-nowrap">
                <span className="text-sm font-semibold text-slate-800 whitespace-nowrap">
                  {formatMoney(silverNisabBDT, currency, prices, lang)}
                </span>
                <WhyTooltip
                  lang={lang}
                  text={
                    lang === 'bn'
                      ? 'হানাফি ও বাংলাদেশে প্রচলিত ফতোয়া অনুযায়ী ৬১২.৩৬ গ্রাম রূপার মূল্যকে নগদ ও মিশ্র সম্পদের নেসাব ধরা হয়।'
                      : '612.36g of silver is the standard Nisab threshold in Hanafi fiqh & Bangladesh for cash and mixed assets.'
                  }
                />
              </div>
            </div>
            <div className="shrink-0">
              <p className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                {t(lang, 'nisabGold')}
              </p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5 whitespace-nowrap">
                {formatMoney(goldNisabBDT, currency, prices, lang)}
              </p>
            </div>
            <div className="shrink-0">
              <p className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                {t(lang, 'zakatRateLabel')}
              </p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5 whitespace-nowrap">
                {lang === 'bn' ? `${toBengaliDigits('2.5')}%` : '2.5%'}
              </p>
            </div>
            <div className="shrink-0">
              <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1 whitespace-nowrap">
                <Calendar className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                <span>{t(lang, 'hijriDateLabel')}</span>
              </p>
              <p className="text-xs sm:text-[13px] font-semibold text-slate-800 mt-0.5 whitespace-nowrap">
                {hijriToday.formatted}
              </p>
            </div>
          </div>
        )}

        {/* Right Action Buttons */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('calculator')}
            className="rounded-xl bg-[#4A9FE0]/15 hover:bg-[#4A9FE0]/25 text-[#1f6fb0] border border-[#4A9FE0]/25 px-4 min-h-[44px] sm:min-h-[38px] text-xs sm:text-sm font-semibold transition-all cursor-pointer"
          >
            {t(lang, 'btnCalculate')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('distribution')}
            className="rounded-xl bg-[#F0A060]/20 hover:bg-[#F0A060]/30 text-[#b45d1a] border border-[#F0A060]/30 px-4 min-h-[44px] sm:min-h-[38px] text-xs sm:text-sm font-semibold transition-all cursor-pointer"
          >
            {t(lang, 'btnDistribute')}
          </button>
        </div>
      </div>
    </section>
  );
};
