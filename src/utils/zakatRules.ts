import type {
  AsnafCategory,
  CalculatorInput,
  EligibilityRules,
  EvaluatedPerson,
  GoldKarat,
  Language,
  Madhhab,
  NisabStandard,
  PersonRecord,
  PriceSettings,
} from '../types/zakat';
import { evaluateHawl } from './hijri';

/**
 * Standard Nisab weights recognized across classical & contemporary fiqh bodies:
 * - Silver Nisab: 612.36 grams (52.5 tolas / 595g-612.36g; 612.36g is standard in Bangladesh / Hanafi subcontinental fatwa)
 * - Gold Nisab: 87.48 grams (7.5 tolas / 85g-87.48g; 87.48g is standard in Bangladesh / Hanafi fatwa)
 */
export const SILVER_NISAB_GRAMS = 612.36;
export const GOLD_NISAB_GRAMS = 87.48;
export const DEFAULT_ZAKAT_RATE = 0.025; // 2.5% (1/40th of zakatable wealth)

export const GOLD_KARAT_PURITY: Record<GoldKarat, number> = {
  24: 1,
  22: 22 / 24,
  21: 21 / 24,
  18: 18 / 24,
};

export interface AsnafInfo {
  id: AsnafCategory;
  arabic: string;
  nameEn: string;
  nameBn: string;
  descriptionEn: string;
  descriptionBn: string;
  defaultPriority: number;
}

/**
 * The 8 eligible recipient categories explicitly enumerated in the Qur'an (Surah At-Tawbah 9:60).
 */
export const ASNAF_CATEGORIES: AsnafInfo[] = [
  {
    id: 'fuqara',
    arabic: 'الفقراء',
    nameEn: 'Al-Fuqara (The Poor)',
    nameBn: 'আল-ফুকারা (দরিদ্র)',
    descriptionEn: 'Those who possess little or no property and cannot meet basic daily necessities.',
    descriptionBn: 'যাদের সম্পদ নেই বা মৌলিক প্রয়োজন মেটানোর মতো পর্যাপ্ত আয় নেই।',
    defaultPriority: 95,
  },
  {
    id: 'masakin',
    arabic: 'المساكين',
    nameEn: 'Al-Masakin (The Needy)',
    nameBn: 'আল-মাসাকিন (অভাবগ্রস্ত)',
    descriptionEn: 'Those who have some income or property, yet it falls short of their basic household needs.',
    descriptionBn: 'যাদের সামান্য আয় বা সম্পদ আছে, কিন্তু তা মৌলিক চাহিদা পূরণে যথেষ্ট নয়।',
    defaultPriority: 88,
  },
  {
    id: 'amil',
    arabic: 'العاملين عليها',
    nameEn: 'Amil (Zakat Administrators)',
    nameBn: 'আমিল (যাকাত সংগ্রহ ও ব্যবস্থাপক)',
    descriptionEn: 'Authorized personnel appointed to collect, manage, and distribute zakat funds.',
    descriptionBn: 'যাকাত সংগ্রহ, সংরক্ষণ ও সুষ্ঠু বণ্টনের কাজে নিয়োজিত দায়িত্বপ্রাপ্ত ব্যক্তি।',
    defaultPriority: 60,
  },
  {
    id: 'muallaf',
    arabic: 'المؤلفة قلوبهم',
    nameEn: 'Muallafatul Qulub (Reconciled Hearts)',
    nameBn: 'মুয়াল্লাফাতুল কুলুব (হৃদয় জয়ের জন্য)',
    descriptionEn: 'New Muslims or those whose hearts are inclined toward Islam and need community support.',
    descriptionBn: 'নও-মুসলিম বা ইসলামের প্রতি আকৃষ্ট ব্যক্তি যাদের সহায়তা প্রয়োজন।',
    defaultPriority: 72,
  },
  {
    id: 'riqab',
    arabic: 'في الرقاب',
    nameEn: 'Ar-Riqab (Freeing Captives)',
    nameBn: 'আর-রিকাব (দাসমুক্তি / বন্দীমুক্তি)',
    descriptionEn: 'Freeing individuals from bondage, wrongful detention, or debt-bondage.',
    descriptionBn: 'দাসত্ব, অন্যায় বন্দিত্ব বা ঋণদাসত্ব থেকে মুক্তির জন্য সহায়তা।',
    defaultPriority: 75,
  },
  {
    id: 'gharimin',
    arabic: 'الغارمين',
    nameEn: 'Al-Gharimin (Those in Debt)',
    nameBn: 'আল-গারিমিন (ঋণগ্রস্ত)',
    descriptionEn: 'Individuals overwhelmed by lawful debt who lack assets beyond basic needs to repay it.',
    descriptionBn: 'বৈধ ঋণে জর্জরিত ব্যক্তি যাদের ঋণ পরিশোধের মতো উদ্বৃত্ত সম্পদ নেই।',
    defaultPriority: 85,
  },
  {
    id: 'fisabilillah',
    arabic: 'في سبيل الله',
    nameEn: 'Fi Sabilillah (In the Cause of Allah)',
    nameBn: 'ফি সাবিলিল্লাহ (আল্লাহর পথে)',
    descriptionEn: 'Striving in the path of Allah, including community welfare, dawah, and charitable education.',
    descriptionBn: 'আল্লাহর পথে ব্যয়, দ্বীনি শিক্ষা, দাওয়াহ ও জনকল্যাণমূলক কাজ।',
    defaultPriority: 68,
  },
  {
    id: 'ibn_sabil',
    arabic: 'ابن السبيل',
    nameEn: 'Ibn as-Sabil (Stranded Travelers)',
    nameBn: 'ইবনুস সাবিল (বিপদ্গ্রস্ত মুসাফির)',
    descriptionEn: 'Travelers stranded away from home without access to their funds, even if wealthy at home.',
    descriptionBn: 'পথে আটকে পড়া মুসাফির যার কাছে নিজ গন্তব্যে ফেরার মতো অর্থ নেই।',
    defaultPriority: 80,
  },
];

export const MADHHAB_DETAILS: Record<
  Madhhab,
  {
    labelEn: string;
    labelBn: string;
    summaryEn: string;
    summaryBn: string;
    defaultNisab: NisabStandard;
    defaultAllowNonMuslim: boolean;
    defaultAllowSayyid: boolean;
  }
> = {
  hanafi: {
    labelEn: 'Hanafi (Default in Bangladesh)',
    labelBn: 'হানাফি (বাংলাদেশে প্রচলিত)',
    summaryEn:
      'Uses the Silver Nisab (612.36g) when both gold and cash/silver are held to benefit the poor. Excludes Banu Hashim/Sayyid, non-Muslims, and ascendants/descendants/spouses.',
    summaryBn:
      'নগদ ও স্বর্ণ-রূপা থাকলে দরিদ্রদের স্বার্থে রূপার নেসাব (৬১২.৩৬ গ্রাম) ধরা হয়। বনু হাশিম/সৈয়দ, অমুসলিম এবং পিতামাতা-সন্তান-স্বামী/স্ত্রীকে যাকাত দেওয়া যায় না।',
    defaultNisab: 'silver',
    defaultAllowNonMuslim: false,
    defaultAllowSayyid: false,
  },
  shafii: {
    labelEn: "Shafi'i",
    labelBn: 'শাফেয়ি',
    summaryEn:
      "Gold and silver are evaluated separately (87.48g gold / 612.36g silver); cash follows gold/silver standard chosen locally. Excludes Banu Hashim and non-Muslims from zakat.",
    summaryBn:
      'স্বর্ণ ও রূপা আলাদাভাবে হিসাব করা হয়। বনু হাশিম ও অমুসলিমদের জন্য যাকাত প্রযোজ্য নয়।',
    defaultNisab: 'gold',
    defaultAllowNonMuslim: false,
    defaultAllowSayyid: false,
  },
  maliki: {
    labelEn: 'Maliki',
    labelBn: 'মালিকি',
    summaryEn:
      'Recognizes gold (87.48g) and silver (612.36g) nisab. Under Muallafatul Qulub, some Maliki scholars allow conditional support; Banu Hashim generally remain ineligible for zakat.',
    summaryBn:
      'স্বর্ণ ও রূপার নেসাব প্রযোজ্য। মুয়াল্লাফাতুল কুলুব খাতে শর্তসাপেক্ষ মতভেদ রয়েছে; বনু হাশিম সাধারণত যাকাত পান না।',
    defaultNisab: 'silver',
    defaultAllowNonMuslim: false,
    defaultAllowSayyid: false,
  },
  hanbali: {
    labelEn: 'Hanbali',
    labelBn: 'হাম্বলি',
    summaryEn:
      'Uses the lower of gold or silver nisab to maximize support for the needy. Some scholars permit giving under Muallafatul Qulub when community benefit is clear.',
    summaryBn:
      'দরিদ্রদের কল্যাণে স্বর্ণ বা রূপার মধ্যে কম নেসাব গ্রহণ করা হয়। মুয়াল্লাফাতুল কুলুব খাতে কিছু শর্তসাপেক্ষ অনুমতি রয়েছে।',
    defaultNisab: 'silver',
    defaultAllowNonMuslim: false,
    defaultAllowSayyid: false,
  },
};

export function computeNisabValueBDT(prices: PriceSettings, standard: NisabStandard): number {
  if (standard === 'gold') {
    return GOLD_NISAB_GRAMS * prices.goldPricePerGramBDT;
  }
  return SILVER_NISAB_GRAMS * prices.silverPricePerGramBDT;
}

export interface CalculatorResult {
  cashTotal: number;
  goldValue: number;
  silverValue: number;
  businessAndInvestments: number;
  grossAssets: number;
  totalDeductions: number;
  netZakatableWealth: number;
  nisabThreshold: number;
  nisabRatioPercent: number;
  meetsNisab: boolean;
  isObligatory: boolean;
  zakatDue: number;
  hawl: ReturnType<typeof evaluateHawl>;
  whyEn: string;
  whyBn: string;
  ushrPreview: number;
  breakdownRows: {
    labelEn: string;
    labelBn: string;
    amountBDT: number;
    type: 'asset' | 'deduction';
    ruleEn: string;
    ruleBn: string;
  }[];
}

/**
 * Computes full Zakat Hishab calculation from the step-by-step Calculator form.
 * Every input value is expected in canonical BDT (except weights in grams).
 */
export function calculateZakatFromForm(
  input: CalculatorInput,
  prices: PriceSettings,
  rules: EligibilityRules,
  lang: Language = 'en'
): CalculatorResult {
  const cashTotal = Math.max(0, input.cashInHand) + Math.max(0, input.bankBalance);
  const goldPurity = GOLD_KARAT_PURITY[input.goldKarat] ?? 1;
  const goldValue = Math.max(0, input.goldGrams) * goldPurity * prices.goldPricePerGramBDT;
  const silverValue = Math.max(0, input.silverGrams) * prices.silverPricePerGramBDT;
  const businessAndInvestments =
    Math.max(0, input.businessInventory) +
    Math.max(0, input.receivables) +
    Math.max(0, input.investments) +
    Math.max(0, input.otherAssets);

  const grossAssets = cashTotal + goldValue + silverValue + businessAndInvestments;

  const totalDeductions =
    Math.max(0, input.immediateDebts) +
    Math.max(0, input.billsDue) +
    Math.max(0, input.loansDueThisYear);

  const netZakatableWealth = Math.max(0, grossAssets - totalDeductions);
  const nisabThreshold = computeNisabValueBDT(prices, input.nisabStandard);
  const nisabRatioPercent =
    nisabThreshold > 0 ? Math.min(100, Math.round((netZakatableWealth / nisabThreshold) * 100)) : 0;
  const meetsNisab = netZakatableWealth >= nisabThreshold && nisabThreshold > 0;

  const hawl = evaluateHawl(input.hawlStartDate, new Date(), lang);
  const hawlSatisfied = !rules.requireHawlForGiving || (hawl ? hawl.isComplete : false);

  const isObligatory =
    input.isMuslim && input.isAdultSaneFree && meetsNisab && hawlSatisfied;

  const zakatDue = isObligatory ? netZakatableWealth * rules.zakatRate : 0;

  // Explain why (transparent fiqh rule explanation)
  let whyEn = '';
  let whyBn = '';
  if (!input.isMuslim || !input.isAdultSaneFree) {
    whyEn =
      'Zakat is obligatory only upon a Muslim who is adult, of sound mind, and financially independent.';
    whyBn =
      'যাকাত কেবল প্রাপ্তবয়স্ক, সুস্থ মস্তিষ্কসম্পন্ন এবং স্বাধীন মুসলিমের ওপর ফরজ।';
  } else if (!meetsNisab) {
    whyEn = `Net zakatable wealth is below the ${input.nisabStandard === 'silver' ? 'Silver (612.36g)' : 'Gold (87.48g)'} Nisab threshold, so Zakat is not obligatory.`;
    whyBn = `নিট যাকাতযোগ্য সম্পদ ${input.nisabStandard === 'silver' ? 'রূপা (৬১২.৩৬ গ্রাম)' : 'স্বর্ণ (৮৭.৪৮ গ্রাম)'} নেসাবের চেয়ে কম হওয়ায় যাকাত ফরজ নয়।`;
  } else if (!hawlSatisfied) {
    whyEn = hawl
      ? `Net wealth meets Nisab, but 1 Hijri lunar year (Hawl) is not yet complete (${hawl.daysRemaining} days remaining).`
      : 'Net wealth meets Nisab; enter the date wealth reached Nisab to verify Hawl (1 lunar year).';
    whyBn = hawl
      ? `সম্পদ নেসাব পরিমাণ হলেও এখনো ১ হিজরি বছর (হাওল) পূর্ণ হয়নি (আরও ${hawl.daysRemaining} দিন বাকি)।`
      : 'সম্পদ নেসাব পরিমাণ; হাওল (১ চান্দ্র বছর) যাচাই করতে নেসাবে পৌঁছানোর তারিখ লিখুন।';
  } else {
    whyEn = `All conditions met: Muslim, adult/sane, Net Wealth >= ${input.nisabStandard === 'silver' ? 'Silver' : 'Gold'} Nisab, and 1 Hijri year (Hawl) completed. Zakat = 2.5% of net zakatable wealth.`;
    whyBn = `সকল শর্ত পূরণ হয়েছে: মুসলিম, প্রাপ্তবয়স্ক, নিট সম্পদ নেসাবের সমান বা বেশি এবং ১ হিজরি বছর (হাওল) পূর্ণ হয়েছে। যাকাত = নিট সম্পদের ২.৫%।`;
  }

  // Optional Ushr (agricultural produce preview module: 10% rain-fed / 5% irrigated)
  const ushrRate = input.ushrIrrigation === 'natural' ? 0.1 : 0.05;
  const ushrPreview = Math.max(0, input.ushrProduceValue) * ushrRate;

  const breakdownRows: CalculatorResult['breakdownRows'] = [
    {
      labelEn: 'Cash in Hand & Bank Balance',
      labelBn: 'নগদ টাকা ও ব্যাংক ব্যালেন্স',
      amountBDT: cashTotal,
      type: 'asset',
      ruleEn: '100% of liquid cash and bank savings held on zakat date.',
      ruleBn: 'যাকাতের তারিখে হাতে থাকা নগদ ও ব্যাংক সঞ্চয়ের সম্পূর্ণ অংশ।',
    },
    {
      labelEn: `Gold (${input.goldGrams}g, ${input.goldKarat}K)`,
      labelBn: `স্বর্ণ (${input.goldGrams} গ্রাম, ${input.goldKarat} ক্যারেট)`,
      amountBDT: goldValue,
      type: 'asset',
      ruleEn: `Adjusted by ${input.goldKarat}K purity (${Math.round(goldPurity * 100)}%) against 24K market rate.`,
      ruleBn: `${input.goldKarat} ক্যারেট বিশুদ্ধতা (${Math.round(goldPurity * 100)}%) অনুযায়ী ২৪ ক্যারেট দরে মূল্যায়িত।`,
    },
    {
      labelEn: `Silver (${input.silverGrams}g)`,
      labelBn: `রূপা (${input.silverGrams} গ্রাম)`,
      amountBDT: silverValue,
      type: 'asset',
      ruleEn: 'Valued at current pure silver price per gram.',
      ruleBn: 'প্রতি গ্রাম রূপার বর্তমান বাজারদরে মূল্যায়িত।',
    },
    {
      labelEn: 'Business Inventory / Trade Goods',
      labelBn: 'ব্যবসায়িক পণ্য ও মজুদ',
      amountBDT: Math.max(0, input.businessInventory),
      type: 'asset',
      ruleEn: 'Current market resale value of stock held for trade.',
      ruleBn: 'বিক্রয়ের জন্য রক্ষিত পণ্যের বর্তমান বাজারমূল্য।',
    },
    {
      labelEn: 'Receivables (Likely to be Repaid)',
      labelBn: 'পাওনা টাকা (ফেরত পাওয়ার সম্ভাবনা আছে)',
      amountBDT: Math.max(0, input.receivables),
      type: 'asset',
      ruleEn: 'Strong debts owed to you that the borrower acknowledges and can repay.',
      ruleBn: 'নিশ্চিত পাওনা যা ফেরত পাওয়ার প্রবল সম্ভাবনা রয়েছে।',
    },
    {
      labelEn: 'Investments & Trade Shares',
      labelBn: 'বিনিয়োগ ও ব্যবসায়িক শেয়ার',
      amountBDT: Math.max(0, input.investments),
      type: 'asset',
      ruleEn: 'Zakatable market value of trade shares/sukuk/funds.',
      ruleBn: 'ট্রেডিং শেয়ার বা বিনিয়োগের যাকাতযোগ্য বাজারমূল্য।',
    },
    {
      labelEn: 'Other Zakatable Assets',
      labelBn: 'অন্যান্য যাকাতযোগ্য সম্পদ',
      amountBDT: Math.max(0, input.otherAssets),
      type: 'asset',
      ruleEn: 'Foreign currency, digital wallets, or savings certificates.',
      ruleBn: 'বৈদেশিক মুদ্রা, মোবাইল ওয়ালেট বা সঞ্চয়পত্র।',
    },
    {
      labelEn: 'Immediate Debts, Bills & Due Loans',
      labelBn: 'তাৎক্ষণিক ঋণ, বকেয়া বিল ও চলতি বছরের কিস্তি',
      amountBDT: totalDeductions,
      type: 'deduction',
      ruleEn: 'Short-term liabilities due within the current year are deducted from gross assets.',
      ruleBn: 'চলতি বছরে পরিশোধযোগ্য ঋণ ও বকেয়া দায় মোট সম্পদ থেকে বাদ যায়।',
    },
  ];

  return {
    cashTotal,
    goldValue,
    silverValue,
    businessAndInvestments,
    grossAssets,
    totalDeductions,
    netZakatableWealth,
    nisabThreshold,
    nisabRatioPercent,
    meetsNisab,
    isObligatory,
    zakatDue,
    hawl,
    whyEn,
    whyBn,
    ushrPreview,
    breakdownRows,
  };
}

/**
 * Evaluates a registered individual/household against configurable Madhhab & Zakat eligibility rules:
 * 1. Must Give (Sahib-e-Nisab): Muslim + Adult/Sane/Free + Net Wealth >= Nisab + Hawl complete
 * 2. Eligible to Receive: Net Wealth < Nisab + belongs to 1 of 8 Qur'an 9:60 Asnaf categories
 *    AND NOT blocked by non-receivable disqualifiers (Sayyid/Banu Hashim, non-Muslim, immediate family)
 * 3. Neither: e.g. above Nisab with incomplete Hawl, or below Nisab but in a disqualified group
 */
export function evaluatePersonStatus(
  person: PersonRecord,
  prices: PriceSettings,
  rules: EligibilityRules,
  lang: Language = 'en'
): EvaluatedPerson {
  const netWealth = Math.max(0, person.totalAssets - person.debts);
  const nisabThreshold = computeNisabValueBDT(prices, rules.nisabStandard);
  const hawl = person.hawlStartDate ? evaluateHawl(person.hawlStartDate, new Date(), lang) : null;
  const meetsNisab = netWealth >= nisabThreshold && nisabThreshold > 0;
  const hawlComplete = !rules.requireHawlForGiving || (hawl ? hawl.isComplete : false);

  const ruleFlags: string[] = [];

  // Check 1: Sahib-e-Nisab (Zakat Payer)
  if (person.isMuslim && person.isAdultSaneFree && meetsNisab && hawlComplete) {
    const zakatDue = netWealth * rules.zakatRate;
    return {
      person,
      status: 'must_give',
      netWealth,
      nisabThreshold,
      zakatDue,
      hawl,
      needLevel: 'Low',
      priorityScore: 0,
      whySummary: `Net wealth exceeds ${rules.nisabStandard === 'silver' ? 'Silver' : 'Gold'} Nisab and 1 Hijri year (Hawl) is complete. Must pay 2.5%.`,
      whySummaryBn: `নিট সম্পদ নেসাবের সমান বা বেশি এবং ১ হিজরি বছর (হাওল) পূর্ণ হয়েছে। ২.৫% যাকাত ফরজ।`,
      ruleFlags: ['Sahib-e-Nisab', 'Hawl Complete'],
    };
  }

  // Above Nisab, but Hawl incomplete or non-obligatory status
  if (meetsNisab) {
    const reasonEn = !person.isMuslim
      ? 'Not Muslim: Zakat is an act of worship obligatory only upon Muslims.'
      : !person.isAdultSaneFree
      ? 'Not adult/sane/free: Does not meet obligatory capacity conditions.'
      : hawl
      ? `Above Nisab, but Hawl is incomplete (${hawl.daysRemaining} days left). Cannot receive Zakat because they own Nisab.`
      : 'Above Nisab, Hawl start date not reached 1 lunar year yet. Cannot receive Zakat.';

    const reasonBn = !person.isMuslim
      ? 'অমুসলিম: যাকাত কেবল মুসলিমদের ওপর ফরজ।'
      : !person.isAdultSaneFree
      ? 'প্রাপ্তবয়স্ক/সুস্থ শর্ত পূরণ হয়নি।'
      : hawl
      ? `নেসাব পরিমাণ সম্পদ আছে, কিন্তু হাওল পূর্ণ হয়নি (আরও ${hawl.daysRemaining} দিন বাকি)। নেসাব মালিক হওয়ায় যাকাত গ্রহণযোগ্য নন।`
      : 'নেসাব পরিমাণ সম্পদ আছে, কিন্তু হাওল পূর্ণ হয়নি; তাই যাকাত দেওয়া বা নেওয়া প্রযোজ্য নয়।';

    return {
      person,
      status: 'neither',
      netWealth,
      nisabThreshold,
      zakatDue: 0,
      hawl,
      needLevel: 'Low',
      priorityScore: 0,
      whySummary: reasonEn,
      whySummaryBn: reasonBn,
      ruleFlags: ['Above Nisab', 'Hawl Incomplete'],
    };
  }

  // Below Nisab: evaluate Disqualifiers before granting Eligible status
  if (rules.excludeImmediateFamily && ['parent_grandparent', 'child_grandchild', 'spouse'].includes(person.relationToPayer)) {
    ruleFlags.push('Immediate Family Excluded');
    return {
      person,
      status: 'neither',
      netWealth,
      nisabThreshold,
      zakatDue: 0,
      hawl,
      needLevel: 'Moderate',
      priorityScore: 0,
      whySummary:
        'Disqualified: Zakat cannot be given to one’s own parents, grandparents, children, grandchildren, or spouse.',
      whySummaryBn:
        'অযোগ্য: নিজের পিতামাতা, দাদা-দাদি/নানা-নানি, সন্তান-নাতি বা স্বামী/স্ত্রীকে যাকাত দেওয়া যায় না।',
      ruleFlags,
    };
  }

  if (person.isSayyidHashimi && !rules.allowSayyidRecipients) {
    ruleFlags.push(`Madhhab Flag (${rules.madhhab}): Banu Hashim / Sayyid`);
    return {
      person,
      status: 'neither',
      netWealth,
      nisabThreshold,
      zakatDue: 0,
      hawl,
      needLevel: 'Moderate',
      priorityScore: 0,
      whySummary:
        `Madhhab rule (${rules.madhhab}): Descendants of Banu Hashim / Sayyid cannot receive obligatory Zakat (give Sadaqah instead). Configurable in Settings.`,
      whySummaryBn:
        `মাজহাব বিধান (${rules.madhhab}): বনু হাশিম / সৈয়দ বংশীয়দের যাকাত দেওয়া যায় না (নফল সদকা দেওয়া যাবে)। সেটিংস থেকে পরিবর্তনযোগ্য।`,
      ruleFlags,
    };
  }

  if (!person.isMuslim && !rules.allowNonMuslimRecipients) {
    ruleFlags.push(`Madhhab Flag (${rules.madhhab}): Non-Muslim`);
    return {
      person,
      status: 'neither',
      netWealth,
      nisabThreshold,
      zakatDue: 0,
      hawl,
      needLevel: 'Moderate',
      priorityScore: 0,
      whySummary:
        `Madhhab rule (${rules.madhhab}): Obligatory Zakat is restricted to Muslims (charity/Sadaqah is always encouraged). Configurable in Settings.`,
      whySummaryBn:
        `মাজহাব বিধান (${rules.madhhab}): ফরজ যাকাত মুসলিমদের জন্য নির্ধারিত (নফল দান সর্বদা উৎসাহিত)। সেটিংস থেকে পরিবর্তনযোগ্য।`,
      ruleFlags,
    };
  }

  if (person.asnafCategory === 'none') {
    ruleFlags.push('No Asnaf Category Assigned');
    return {
      person,
      status: 'neither',
      netWealth,
      nisabThreshold,
      zakatDue: 0,
      hawl,
      needLevel: 'Low',
      priorityScore: 0,
      whySummary: 'Below Nisab, but not assigned to one of the 8 Qur’anic Asnaf categories (9:60).',
      whySummaryBn: 'নেসাবের নিচে, তবে কুরআনের (৯:৬০) ৮টি যাকাত খাতের কোনোটিতে অন্তর্ভুক্ত নন।',
      ruleFlags,
    };
  }

  // Eligible to receive! Compute Priority Score (0-100) & Need Level
  const asnafMeta = ASNAF_CATEGORIES.find((a) => a.id === person.asnafCategory);
  const perCapitaMonthly = person.monthlyIncome / Math.max(1, person.familySize);
  const incomeFactor = perCapitaMonthly < 2500 ? 35 : perCapitaMonthly < 5000 ? 25 : perCapitaMonthly < 8000 ? 15 : 5;
  const debtRatio = person.debts > person.totalAssets ? 20 : person.debts > 0 ? 10 : 0;
  const dependentFactor = Math.min(15, person.dependents * 3);
  const categoryBase = Math.round((asnafMeta?.defaultPriority ?? 70) * 0.3);
  const priorityScore = Math.min(99, Math.max(25, incomeFactor + debtRatio + dependentFactor + categoryBase));

  const needLevel: EvaluatedPerson['needLevel'] =
    priorityScore >= 82 ? 'Critical' : priorityScore >= 65 ? 'High' : priorityScore >= 45 ? 'Moderate' : 'Low';

  if (person.isSayyidHashimi && rules.allowSayyidRecipients) {
    ruleFlags.push('Sayyid Allowed (Override)');
  }
  if (!person.isMuslim && rules.allowNonMuslimRecipients) {
    ruleFlags.push('Non-Muslim Allowed (Override)');
  }
  ruleFlags.push(asnafMeta?.nameEn || person.asnafCategory);

  return {
    person,
    status: 'eligible_receive',
    netWealth,
    nisabThreshold,
    zakatDue: 0,
    hawl,
    needLevel,
    priorityScore,
    whySummary: `Below Nisab and qualifies under ${asnafMeta?.nameEn} (Qur'an 9:60). Priority score ${priorityScore}/100 based on income per dependent and debt load.`,
    whySummaryBn: `সম্পদ নেসাবের নিচে এবং কুরআন (৯:৬০) অনুযায়ী '${asnafMeta?.nameBn}' খাতে যোগ্য। পরিবার ও ঋণের ভিত্তিতে অগ্রাধিকার স্কোর ${priorityScore}/১০০।`,
    ruleFlags,
  };
}
