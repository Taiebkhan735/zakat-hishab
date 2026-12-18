import { CURRENCY_META } from '../constants/zakat';
import type { Currency, Language, PriceSettings } from '../types/zakat';
import { toBengaliDigits } from './hijri';

export { CURRENCY_META };

export function convertFromBDT(amountBDT: number, currency: Currency, prices: PriceSettings): number {
  const safe = Number.isFinite(amountBDT) ? amountBDT : 0;
  if (currency === 'BDT') return safe;
  if (currency === 'USD') return safe / (prices.usdToBdt > 0 ? prices.usdToBdt : 120);
  if (currency === 'SAR') return safe / (prices.sarToBdt > 0 ? prices.sarToBdt : 32);
  return safe;
}

export function convertToBDT(amount: number, currency: Currency, prices: PriceSettings): number {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === 'BDT') return safe;
  if (currency === 'USD') return safe * (prices.usdToBdt > 0 ? prices.usdToBdt : 120);
  if (currency === 'SAR') return safe * (prices.sarToBdt > 0 ? prices.sarToBdt : 32);
  return safe;
}

/**
 * Formats a canonical BDT amount in the chosen currency and language.
 * Uses Bengali digits and localized compact units (হাজার / লাখ / কোটি) in বাংলা mode.
 */
export function formatMoney(
  amountBDT: number,
  currency: Currency,
  prices: PriceSettings,
  lang: Language = 'en',
  options?: { compact?: boolean; decimals?: number }
): string {
  const safeAmount = Number.isFinite(amountBDT) ? amountBDT : 0;
  const converted = convertFromBDT(safeAmount, currency, prices);
  const symbol = CURRENCY_META[currency].symbol;
  const decimals = options?.decimals ?? (currency === 'BDT' ? 0 : 2);

  if (options?.compact) {
    const abs = Math.abs(converted);
    let numText: string;
    let suffix = '';
    if (currency === 'BDT') {
      if (abs >= 10_000_000) {
        numText = (converted / 10_000_000).toFixed(2);
        suffix = lang === 'bn' ? ' কোটি' : 'Cr';
      } else if (abs >= 100_000) {
        numText = (converted / 100_000).toFixed(2);
        suffix = lang === 'bn' ? ' লাখ' : 'L';
      } else if (abs >= 1_000) {
        numText = (converted / 1_000).toFixed(1);
        suffix = lang === 'bn' ? ' হা.' : 'k';
      } else {
        numText = converted.toFixed(0);
      }
    } else {
      if (abs >= 1_000_000) {
        numText = (converted / 1_000_000).toFixed(2);
        suffix = lang === 'bn' ? ' মি.' : 'M';
      } else if (abs >= 1_000) {
        numText = (converted / 1_000).toFixed(1);
        suffix = lang === 'bn' ? ' হা.' : 'k';
      } else {
        numText = converted.toFixed(decimals);
      }
    }
    const result = `${symbol}${numText}${suffix}`;
    return lang === 'bn' ? toBengaliDigits(result) : result;
  }

  const formattedNumber = new Intl.NumberFormat(currency === 'BDT' ? 'en-IN' : 'en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(converted);

  const result = `${symbol}${formattedNumber}`;
  return lang === 'bn' ? toBengaliDigits(result) : result;
}

export function formatShortNumber(value: number, currencySymbol: string, lang: Language): string {
  const abs = Math.abs(value);
  let text: string;
  if (abs >= 1_000_000) {
    text = `${currencySymbol}${(value / 1_000_000).toFixed(1)}${lang === 'bn' ? 'মি' : 'M'}`;
  } else if (abs >= 1_000) {
    text = `${currencySymbol}${Math.round(value / 1_000)}${lang === 'bn' ? 'হা' : 'k'}`;
  } else {
    text = `${currencySymbol}${Math.round(value)}`;
  }
  return lang === 'bn' ? toBengaliDigits(text) : text;
}
