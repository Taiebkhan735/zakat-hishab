import React, { useState } from 'react';
import { Calendar, Coins, Edit3, RefreshCw, Check, X } from 'lucide-react';
import type { Currency, Language, PriceSettings, TabKey } from '../types/zakat';
import { convertFromBDT, convertToBDT, formatMoney } from '../utils/currency';
import { computeNisabValueBDT } from '../utils/zakatRules';
import { getHijriParts, toBengaliDigits } from '../utils/hijri';
import { t } from '../i18n/translations';
import { WhyTooltip } from './WhyTooltip';

interface HeaderStripProps {
  prices: PriceSettings;
  onUpdatePrices: (next: PriceSettings) => void;
  currency: Currency;
  lang: Language;
  onNavigate: (tab: TabKey) => void;
  onOpenSettings: () => void;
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
  const [goldInput, setGoldInput] = useState(() =>
    convertFromBDT(prices.goldPricePerGramBDT, currency, prices).toFixed(currency === 'BDT' ? 0 : 2)
  );
  const [silverInput, setSilverInput] = useState(() =>
    convertFromBDT(prices.silverPricePerGramBDT, currency, prices).toFixed(currency === 'BDT' ? 0 : 2)
  );

  const hijriToday = getHijriParts(new Date(), lang);
  const silverNisabBDT = computeNisabValueBDT(prices, 'silver');
  const goldNisabBDT = computeNisabValueBDT(prices, 'gold');

  const lastUpdatedLabel = new Date(prices.lastUpdated).toLocaleDateString(
    lang === 'bn' ? 'bn-BD' : 'en-US',
    { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
  );

  const openEditor = () => {
    setGoldInput(
      convertFromBDT(prices.goldPricePerGramBDT, currency, prices).toFixed(currency === 'BDT' ? 0 : 2)
    );
    setSilverInput(
      convertFromBDT(prices.silverPricePerGramBDT, currency, prices).toFixed(currency === 'BDT' ? 0 : 2)
    );
    setEditing(true);
  };

  const savePrices = () => {
    const goldVal = parseFloat(goldInput);
    const silverVal = parseFloat(silverInput);
    if (Number.isFinite(goldVal) && goldVal > 0 && Number.isFinite(silverVal) && silverVal > 0) {
      onUpdatePrices({
        ...prices,
        goldPricePerGramBDT: Math.round(convertToBDT(goldVal, currency, prices)),
        silverPricePerGramBDT: Math.round(convertToBDT(silverVal, currency, prices)),
        lastUpdated: new Date().toISOString(),
      });
    }
    setEditing(false);
  };

  return (
    <section className="glass-card px-4 py-4 sm:px-6 sm:py-4">
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        {/* Left badge (mirrors "Binance Coin - Orion Protocol" header badge) */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-orange-400 flex items-center justify-center shadow-sm text-white">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-800 text-sm sm:text-base">
                {lang === 'bn' ? 'নিসাব ও বাজার দর' : 'Nisab & Metal Rates'}
              </span>
              <button
                type="button"
                onClick={openEditor}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-600 transition-colors cursor-pointer"
                title={t(lang, 'editPrices')}
              >
                <Edit3 className="w-3 h-3" />
                <span>{lang === 'bn' ? 'সম্পাদনা' : 'Edit'}</span>
              </button>
              {prices.metalsApiKey && (
                <button
                  type="button"
                  onClick={onFetchLivePrices}
                  disabled={fetchingPrices}
                  className="inline-flex items-center gap-1 rounded-full bg-sky-50 hover:bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${fetchingPrices ? 'animate-spin' : ''}`} />
                  <span>{t(lang, 'fetchLive')}</span>
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t(lang, 'lastUpdated')}: {lastUpdatedLabel}
              {priceStatusMsg && <span className="ml-2 text-sky-600 font-medium">{priceStatusMsg}</span>}
            </p>
          </div>
        </div>

        {/* Center Metrics Row */}
        {editing ? (
          <div className="flex flex-wrap items-center gap-3 bg-white/70 rounded-2xl p-2.5 border border-slate-200/80">
            <label className="flex flex-col text-[11px] text-slate-500">
              <span>{t(lang, 'goldPerGram')} ({currency})</span>
              <input
                type="number"
                step="any"
                value={goldInput}
                onChange={(e) => setGoldInput(e.target.value)}
                className="mt-0.5 w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </label>
            <label className="flex flex-col text-[11px] text-slate-500">
              <span>{t(lang, 'silverPerGram')} ({currency})</span>
              <input
                type="number"
                step="any"
                value={silverInput}
                onChange={(e) => setSilverInput(e.target.value)}
                className="mt-0.5 w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </label>
            <div className="flex items-center gap-1.5 self-end pb-0.5">
              <button
                type="button"
                onClick={savePrices}
                className="inline-flex items-center gap-1 rounded-lg bg-[#4A9FE0] text-white px-3 py-1.5 text-xs font-medium hover:bg-sky-600 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'সংরক্ষণ' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="inline-flex items-center rounded-lg bg-slate-100 text-slate-600 p-1.5 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-5 flex-1 xl:px-4">
            <div>
              <p className="text-[11px] text-slate-500 font-medium">{t(lang, 'goldPerGram')}</p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5">
                {formatMoney(prices.goldPricePerGramBDT, currency, prices, lang)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-medium">{t(lang, 'silverPerGram')}</p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5">
                {formatMoney(prices.silverPricePerGramBDT, currency, prices, lang)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                <span>{t(lang, 'nisabSilver')}</span>
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <p className="text-sm font-semibold text-slate-800">
                  {formatMoney(silverNisabBDT, currency, prices, lang)}
                </p>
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
            <div>
              <p className="text-[11px] text-slate-500 font-medium">{t(lang, 'nisabGold')}</p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5">
                {formatMoney(goldNisabBDT, currency, prices, lang)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-medium">{t(lang, 'zakatRateLabel')}</p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5">
                {lang === 'bn' ? `${toBengaliDigits('2.5')}%` : '2.5%'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                <Calendar className="w-3 h-3 text-slate-400" />
                <span>{t(lang, 'hijriDateLabel')}</span>
              </p>
              <p className="text-xs sm:text-[13px] font-semibold text-slate-800 mt-0.5 leading-snug">
                {hijriToday.formatted}
              </p>
            </div>
          </div>
        )}

        {/* Right Action Buttons (mirrors blue Supply / orange Borrow pills) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('calculator')}
            className="rounded-xl bg-[#4A9FE0]/15 hover:bg-[#4A9FE0]/25 text-[#2d82c4] border border-[#4A9FE0]/25 px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer"
          >
            {t(lang, 'btnCalculate')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('distribution')}
            className="rounded-xl bg-[#F0A060]/20 hover:bg-[#F0A060]/30 text-[#c9722c] border border-[#F0A060]/30 px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer"
          >
            {t(lang, 'btnDistribute')}
          </button>
        </div>
      </div>
    </section>
  );
};
