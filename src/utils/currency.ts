import type { Currency, Language, PriceSettings } from '../types/zakat';
import { toBengaliDigits } from './hijri';

export const CURRENCY_META: Record<Currency, { symbol: string; code: Currency; label: string }> = {
  BDT: { symbol: '৳', code: 'BDT', label: 'BDT (৳)' },
  USD: { symbol: '$', code: 'USD', label: 'USD ($)' },
  SAR: { symbol: '﷼', code: 'SAR', label: 'SAR (﷼)' },
};

/**
 * Converts a canonical BDT amount to the active display currency.
 */
export function convertFromBDT(amountBDT: number, currency: Currency, prices: PriceSettings): number {
  if (currency === 'BDT') return amountBDT;
  if (currency === 'USD') return amountBDT / (prices.usdToBdt || 120);
  if (currency === 'SAR') return amountBDT / (prices.sarToBdt || 32);
  return amountBDT;
}

/**
 * Converts an amount entered in the active currency back to canonical BDT.
 */
export function convertToBDT(amount: number, currency: Currency, prices: PriceSettings): number {
  if (currency === 'BDT') return amount;
  if (currency === 'USD') return amount * (prices.usdToBdt || 120);
  if (currency === 'SAR') return amount * (prices.sarToBdt || 32);
  return amount;
}

/**
 * Formats a canonical BDT amount in the chosen currency and language.
 */
export function formatMoney(
  amountBDT: number,
  currency: Currency,
  prices: PriceSettings,
  lang: Language = 'en',
  options?: { compact?: boolean; decimals?: number }
): string {
  const converted = convertFromBDT(amountBDT, currency, prices);
  const symbol = CURRENCY_META[currency].symbol;
  const decimals = options?.decimals ?? (currency === 'BDT' ? 0 : 2);

  if (options?.compact) {
    const abs = Math.abs(converted);
    let text: string;
    if (currency === 'BDT') {
      if (abs >= 10_000_000) text = `${(converted / 10_000_000).toFixed(2)}Cr`;
      else if (abs >= 100_000) text = `${(converted / 100_000).toFixed(2)}L`;
      else if (abs >= 1_000) text = `${(converted / 1_000).toFixed(1)}k`;
      else text = converted.toFixed(0);
    } else {
      if (abs >= 1_000_000) text = `${(converted / 1_000_000).toFixed(2)}M`;
      else if (abs >= 1_000) text = `${(converted / 1_000).toFixed(1)}k`;
      else text = converted.toFixed(decimals);
    }
    const result = `${symbol}${text}`;
    return lang === 'bn' ? toBengaliDigits(result) : result;
  }

  const formattedNumber = new Intl.NumberFormat(currency === 'BDT' ? 'en-IN' : 'en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(converted);

  const result = `${symbol}${formattedNumber}`;
  return lang === 'bn' ? toBengaliDigits(result) : result;
}
