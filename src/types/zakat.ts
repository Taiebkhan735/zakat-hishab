export type Language = 'en' | 'bn';

export type Currency = 'BDT' | 'USD' | 'SAR';

export type NisabStandard = 'silver' | 'gold';

export type Madhhab = 'hanafi' | 'shafii' | 'maliki' | 'hanbali';

export type TabKey = 'dashboard' | 'calculator' | 'people' | 'distribution' | 'settings';

export type AsnafCategory =
  | 'fuqara'
  | 'masakin'
  | 'amil'
  | 'muallaf'
  | 'riqab'
  | 'gharimin'
  | 'fisabilillah'
  | 'ibn_sabil';

export type PersonStatus = 'must_give' | 'eligible_receive' | 'neither';

export type RelationToPayer =
  | 'none'
  | 'parent_grandparent'
  | 'child_grandchild'
  | 'spouse'
  | 'extended_relative';

export type GoldKarat = 24 | 22 | 21 | 18;

export interface AssetMix {
  cash: number;
  goldSilver: number;
  businessGoods: number;
  investmentsReceivables: number;
  other: number;
}

export interface PersonRecord {
  id: string;
  name: string;
  familySize: number;
  monthlyIncome: number; // stored in BDT
  totalAssets: number; // stored in BDT
  debts: number; // stored in BDT
  dependents: number;
  isSayyidHashimi: boolean;
  isMuslim: boolean;
  isAdultSaneFree: boolean;
  relationToPayer: RelationToPayer;
  asnafCategory: AsnafCategory | 'none';
  hawlStartDate: string; // YYYY-MM-DD (Gregorian date when wealth first reached Nisab)
  occupation: string;
  area: string;
  notes: string;
  assetMix?: AssetMix; // optional asset breakdown for dashboard top 3 assets
}

export interface DistributionRecord {
  id: string;
  payerId: string;
  payerName: string;
  recipientId: string;
  recipientName: string;
  category: AsnafCategory;
  amount: number; // stored in BDT
  date: string; // YYYY-MM-DD
  method: 'Cash' | 'bKash / Nagad' | 'Bank Transfer' | 'In-Kind';
  note: string;
}

export interface PriceSettings {
  goldPricePerGramBDT: number; // 24K gold price per gram in BDT
  silverPricePerGramBDT: number; // 999 silver price per gram in BDT
  usdToBdt: number;
  sarToBdt: number;
  lastUpdated: string; // ISO string
  metalsApiKey: string;
}

export interface EligibilityRules {
  madhhab: Madhhab;
  nisabStandard: NisabStandard;
  zakatRate: number; // 0.025 (2.5%)
  allowNonMuslimRecipients: boolean;
  allowSayyidRecipients: boolean;
  excludeImmediateFamily: boolean; // parents, grandparents, children, grandchildren, spouse
  requireHawlForGiving: boolean;
}

export interface CalculatorInput {
  personName: string;
  cashInHand: number;
  bankBalance: number;
  goldGrams: number;
  goldKarat: GoldKarat;
  silverGrams: number;
  businessInventory: number;
  receivables: number;
  investments: number;
  otherAssets: number;
  immediateDebts: number;
  billsDue: number;
  loansDueThisYear: number;
  nisabStandard: NisabStandard;
  hawlStartDate: string;
  isMuslim: boolean;
  isAdultSaneFree: boolean;
  // Optional future-module estimates (kept separate from 2.5% cash/wealth total unless user previews)
  ushrProduceValue: number;
  ushrIrrigation: 'natural' | 'artificial';
}

export interface HawlEvaluation {
  startDateGregorian: string;
  startHijriFormatted: string;
  completionDateGregorian: string;
  completionHijriFormatted: string;
  daysElapsed: number;
  daysRemaining: number;
  totalHawlDays: number;
  isComplete: boolean;
  isDueSoon: boolean; // <= 30 days remaining
  progressPercent: number;
}

export interface EvaluatedPerson {
  person: PersonRecord;
  status: PersonStatus;
  netWealth: number;
  nisabThreshold: number;
  zakatDue: number;
  hawl: HawlEvaluation | null;
  needLevel: 'Critical' | 'High' | 'Moderate' | 'Low';
  priorityScore: number; // 0-100
  whySummary: string;
  whySummaryBn: string;
  ruleFlags: string[];
}
