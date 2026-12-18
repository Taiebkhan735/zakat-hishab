import {
  DEFAULT_CALCULATOR_INPUT,
  DEFAULT_PRICES,
  DEFAULT_RULES,
} from '../data/seedData';
import type {
  CalculatorInput,
  Currency,
  DistributionRecord,
  EligibilityRules,
  Language,
  PersonRecord,
  PriceSettings,
} from '../types/zakat';

export function sanitizeLanguage(raw: unknown): Language {
  return raw === 'bn' ? 'bn' : 'en';
}

export function sanitizeCurrency(raw: unknown): Currency {
  return raw === 'USD' || raw === 'SAR' || raw === 'BDT' ? raw : 'BDT';
}

export function sanitizePrices(raw: unknown): PriceSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return DEFAULT_PRICES;
  const r = raw as Partial<PriceSettings>;
  return {
    goldPricePerGramBDT:
      typeof r.goldPricePerGramBDT === 'number' && r.goldPricePerGramBDT > 0
        ? r.goldPricePerGramBDT
        : DEFAULT_PRICES.goldPricePerGramBDT,
    silverPricePerGramBDT:
      typeof r.silverPricePerGramBDT === 'number' && r.silverPricePerGramBDT > 0
        ? r.silverPricePerGramBDT
        : DEFAULT_PRICES.silverPricePerGramBDT,
    usdToBdt:
      typeof r.usdToBdt === 'number' && r.usdToBdt > 0 ? r.usdToBdt : DEFAULT_PRICES.usdToBdt,
    sarToBdt:
      typeof r.sarToBdt === 'number' && r.sarToBdt > 0 ? r.sarToBdt : DEFAULT_PRICES.sarToBdt,
    lastUpdated: typeof r.lastUpdated === 'string' ? r.lastUpdated : DEFAULT_PRICES.lastUpdated,
    metalsApiKey: typeof r.metalsApiKey === 'string' ? r.metalsApiKey : '',
  };
}

export function sanitizeRules(raw: unknown): EligibilityRules {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return DEFAULT_RULES;
  const r = raw as Partial<EligibilityRules>;
  const madhhab =
    r.madhhab === 'hanafi' ||
    r.madhhab === 'shafii' ||
    r.madhhab === 'maliki' ||
    r.madhhab === 'hanbali'
      ? r.madhhab
      : DEFAULT_RULES.madhhab;
  const nisabStandard =
    r.nisabStandard === 'gold' || r.nisabStandard === 'silver'
      ? r.nisabStandard
      : DEFAULT_RULES.nisabStandard;
  return {
    madhhab,
    nisabStandard,
    zakatRate: typeof r.zakatRate === 'number' && r.zakatRate > 0 ? r.zakatRate : 0.025,
    allowNonMuslimRecipients: Boolean(r.allowNonMuslimRecipients),
    allowSayyidRecipients: Boolean(r.allowSayyidRecipients),
    excludeImmediateFamily:
      typeof r.excludeImmediateFamily === 'boolean' ? r.excludeImmediateFamily : true,
    requireHawlForGiving:
      typeof r.requireHawlForGiving === 'boolean' ? r.requireHawlForGiving : true,
  };
}

export function sanitizePeople(raw: unknown): PersonRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is PersonRecord => Boolean(item && typeof item === 'object' && 'name' in item))
    .map((p, idx) => ({
      ...p,
      id: typeof p.id === 'string' ? p.id : `p-safe-${idx}`,
      name: String(p.name || 'Unnamed'),
      familySize: Math.max(1, Number(p.familySize) || 1),
      monthlyIncome: Math.max(0, Number(p.monthlyIncome) || 0),
      totalAssets: Math.max(0, Number(p.totalAssets) || 0),
      debts: Math.max(0, Number(p.debts) || 0),
      dependents: Math.max(0, Number(p.dependents) || 0),
      isSayyidHashimi: Boolean(p.isSayyidHashimi),
      isMuslim: typeof p.isMuslim === 'boolean' ? p.isMuslim : true,
      isAdultSaneFree: typeof p.isAdultSaneFree === 'boolean' ? p.isAdultSaneFree : true,
      relationToPayer: p.relationToPayer || 'none',
      asnafCategory: p.asnafCategory || 'none',
      hawlStartDate: typeof p.hawlStartDate === 'string' ? p.hawlStartDate : '',
      occupation: typeof p.occupation === 'string' ? p.occupation : '',
      area: typeof p.area === 'string' ? p.area : '',
      notes: typeof p.notes === 'string' ? p.notes : '',
    }));
}

export function sanitizeDistributions(raw: unknown): DistributionRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is DistributionRecord =>
        Boolean(item && typeof item === 'object' && 'recipientId' in item && 'amount' in item)
    )
    .map((d, idx) => ({
      ...d,
      id: typeof d.id === 'string' ? d.id : `d-safe-${idx}`,
      amount: Math.max(0, Number(d.amount) || 0),
      date: typeof d.date === 'string' ? d.date : '',
      note: typeof d.note === 'string' ? d.note : '',
    }));
}

export function sanitizeCalculatorInput(raw: unknown): CalculatorInput {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return DEFAULT_CALCULATOR_INPUT;
  return { ...DEFAULT_CALCULATOR_INPUT, ...(raw as Partial<CalculatorInput>) };
}
