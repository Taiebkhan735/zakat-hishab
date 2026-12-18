import {
  ASNAF_CATEGORIES,
  DEFAULT_ZAKAT_RATE,
  GOLD_KARAT_PURITY,
  GOLD_NISAB_GRAMS,
  MADHHAB_DETAILS,
  SILVER_NISAB_GRAMS,
  USHR_IRRIGATION_RATE,
  USHR_NATURAL_RATE,
} from '../constants/zakat';
import type {
  CalculatorInput,
  EligibilityRules,
  EvaluatedPerson,
  Language,
  NisabStandard,
  PersonRecord,
  PriceSettings,
} from '../types/zakat';
import { evaluateHawl, getDhakaTodayNoon, toBengaliDigits } from './hijri';

export {
  ASNAF_CATEGORIES,
  DEFAULT_ZAKAT_RATE,
  GOLD_KARAT_PURITY,
  GOLD_NISAB_GRAMS,
  MADHHAB_DETAILS,
  SILVER_NISAB_GRAMS,
};

function cleanNonNegative(n: number): number {
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function computeNisabValueBDT(prices: PriceSettings, standard: NisabStandard): number {
  if (standard === 'gold') {
    return GOLD_NISAB_GRAMS * cleanNonNegative(prices.goldPricePerGramBDT);
  }
  return SILVER_NISAB_GRAMS * cleanNonNegative(prices.silverPricePerGramBDT);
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
 * Pure Zakat calculation function from the Calculator form.
 * Expects monetary fields in canonical BDT and weights in grams.
 */
export function calculateZakatFromForm(
  input: CalculatorInput,
  prices: PriceSettings,
  rules: EligibilityRules,
  lang: Language = 'en',
  referenceDate: Date = getDhakaTodayNoon()
): CalculatorResult {
  const cashTotal = cleanNonNegative(input.cashInHand) + cleanNonNegative(input.bankBalance);
  const goldPurity = GOLD_KARAT_PURITY[input.goldKarat] ?? 1;
  const goldGrams = cleanNonNegative(input.goldGrams);
  const silverGrams = cleanNonNegative(input.silverGrams);

  const goldValue = goldGrams * goldPurity * cleanNonNegative(prices.goldPricePerGramBDT);
  const silverValue = silverGrams * cleanNonNegative(prices.silverPricePerGramBDT);

  const businessInv = cleanNonNegative(input.businessInventory);
  const receivables = cleanNonNegative(input.receivables);
  const investments = cleanNonNegative(input.investments);
  const otherAssets = cleanNonNegative(input.otherAssets);
  const businessAndInvestments = businessInv + receivables + investments + otherAssets;

  const grossAssets = cashTotal + goldValue + silverValue + businessAndInvestments;

  const totalDeductions =
    cleanNonNegative(input.immediateDebts) +
    cleanNonNegative(input.billsDue) +
    cleanNonNegative(input.loansDueThisYear);

  const netZakatableWealth = Math.max(0, grossAssets - totalDeductions);
  const activeStandard = rules.nisabStandard ?? input.nisabStandard;
  const nisabThreshold = computeNisabValueBDT(prices, activeStandard);
  const nisabRatioPercent =
    nisabThreshold > 0
      ? Math.min(100, Math.round((netZakatableWealth / nisabThreshold) * 100))
      : 0;
  const meetsNisab = netZakatableWealth >= nisabThreshold && nisabThreshold > 0;

  const hawl = evaluateHawl(input.hawlStartDate, referenceDate, lang);
  const hawlSatisfied = !rules.requireHawlForGiving || (hawl ? hawl.isComplete : false);

  const isObligatory =
    input.isMuslim && input.isAdultSaneFree && meetsNisab && hawlSatisfied;

  const zakatDue = isObligatory ? netZakatableWealth * rules.zakatRate : 0;

  let whyEn = '';
  let whyBn = '';
  if (!input.isMuslim || !input.isAdultSaneFree) {
    whyEn =
      'Zakat is obligatory only upon a Muslim who is adult, of sound mind, and financially independent.';
    whyBn =
      'যাকাত কেবল প্রাপ্তবয়স্ক, সুস্থ মস্তিষ্কসম্পন্ন এবং স্বাধীন মুসলিমের ওপর ফরজ।';
  } else if (!meetsNisab) {
    whyEn = `Net zakatable wealth is below the ${
      activeStandard === 'silver' ? 'Silver (612.36g)' : 'Gold (87.48g)'
    } Nisab threshold, so Zakat is not obligatory.`;
    whyBn = `নিট যাকাতযোগ্য সম্পদ ${
      activeStandard === 'silver' ? 'রূপা (৬১২.৩৬ গ্রাম)' : 'স্বর্ণ (৮৭.৪৮ গ্রাম)'
    } নেসাবের চেয়ে কম হওয়ায় যাকাত ফরজ নয়।`;
  } else if (!hawlSatisfied) {
    whyEn = hawl
      ? `Net wealth meets Nisab, but 1 Hijri lunar year (Hawl) is not yet complete (${hawl.daysRemaining} days remaining).`
      : 'Net wealth meets Nisab; enter the date wealth reached Nisab to verify Hawl (1 lunar year).';
    whyBn = hawl
      ? `সম্পদ নেসাব পরিমাণ হলেও এখনো ১ হিজরি বছর (হাওল) পূর্ণ হয়নি (আরও ${toBengaliDigits(
          hawl.daysRemaining
        )} দিন বাকি)।`
      : 'সম্পদ নেসাব পরিমাণ; হাওল (১ চান্দ্র বছর) যাচাই করতে নেসাবে পৌঁছানোর তারিখ লিখুন।';
  } else {
    whyEn = `All conditions met: Muslim, adult/sane, Net Wealth >= ${
      activeStandard === 'silver' ? 'Silver' : 'Gold'
    } Nisab, and 1 Hijri year (Hawl) completed. Zakat = 2.5% of net zakatable wealth.`;
    whyBn = `সকল শর্ত পূরণ হয়েছে: মুসলিম, প্রাপ্তবয়স্ক, নিট সম্পদ নেসাবের সমান বা বেশি এবং ১ হিজরি বছর (হাওল) পূর্ণ হয়েছে। যাকাত = নিট সম্পদের ২.৫%।`;
  }

  const ushrRate =
    input.ushrIrrigation === 'natural' ? USHR_NATURAL_RATE : USHR_IRRIGATION_RATE;
  const ushrPreview = cleanNonNegative(input.ushrProduceValue) * ushrRate;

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
      labelEn: `Gold (${goldGrams}g, ${input.goldKarat}K)`,
      labelBn: `স্বর্ণ (${toBengaliDigits(goldGrams)} গ্রাম, ${toBengaliDigits(input.goldKarat)} ক্যারেট)`,
      amountBDT: goldValue,
      type: 'asset',
      ruleEn: `Adjusted by ${input.goldKarat}K purity (${Math.round(goldPurity * 100)}%) against 24K market rate.`,
      ruleBn: `${toBengaliDigits(input.goldKarat)} ক্যারেট বিশুদ্ধতা (${toBengaliDigits(
        Math.round(goldPurity * 100)
      )}%) অনুযায়ী ২৪ ক্যারেট দরে মূল্যায়িত।`,
    },
    {
      labelEn: `Silver (${silverGrams}g)`,
      labelBn: `রূপা (${toBengaliDigits(silverGrams)} গ্রাম)`,
      amountBDT: silverValue,
      type: 'asset',
      ruleEn: 'Valued at current pure silver price per gram.',
      ruleBn: 'প্রতি গ্রাম রূপার বর্তমান বাজারদরে মূল্যায়িত।',
    },
    {
      labelEn: 'Business Inventory / Trade Goods',
      labelBn: 'ব্যবসায়িক পণ্য ও মজুদ',
      amountBDT: businessInv,
      type: 'asset',
      ruleEn: 'Current market resale value of stock held for trade.',
      ruleBn: 'বিক্রয়ের জন্য রক্ষিত পণ্যের বর্তমান বাজারমূল্য।',
    },
    {
      labelEn: 'Receivables (Likely to be Repaid)',
      labelBn: 'পাওনা টাকা (ফেরত পাওয়ার সম্ভাবনা আছে)',
      amountBDT: receivables,
      type: 'asset',
      ruleEn: 'Strong debts owed to you that the borrower acknowledges and can repay.',
      ruleBn: 'নিশ্চিত পাওনা যা ফেরত পাওয়ার প্রবল সম্ভাবনা রয়েছে।',
    },
    {
      labelEn: 'Investments & Trade Shares',
      labelBn: 'বিনিয়োগ ও ব্যবসায়িক শেয়ার',
      amountBDT: investments,
      type: 'asset',
      ruleEn: 'Zakatable market value of trade shares/sukuk/funds.',
      ruleBn: 'ট্রেডিং শেয়ার বা বিনিয়োগের যাকাতযোগ্য বাজারমূল্য।',
    },
    {
      labelEn: 'Other Zakatable Assets',
      labelBn: 'অন্যান্য যাকাতযোগ্য সম্পদ',
      amountBDT: otherAssets,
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
 * Pure eligibility evaluator for a registered individual/household.
 * Guarantees a person can never be both a payer and a receiver.
 */
export function evaluatePersonStatus(
  person: PersonRecord,
  prices: PriceSettings,
  rules: EligibilityRules,
  lang: Language = 'en',
  referenceDate: Date = getDhakaTodayNoon()
): EvaluatedPerson {
  const assets = cleanNonNegative(person.totalAssets);
  const debts = cleanNonNegative(person.debts);
  const netWealth = Math.max(0, assets - debts);
  const nisabThreshold = computeNisabValueBDT(prices, rules.nisabStandard);
  const hawl = person.hawlStartDate
    ? evaluateHawl(person.hawlStartDate, referenceDate, lang)
    : null;
  const meetsNisab = netWealth >= nisabThreshold && nisabThreshold > 0;
  const hawlComplete = !rules.requireHawlForGiving || (hawl ? hawl.isComplete : false);
  const madhhabNameBn = MADHHAB_DETAILS[rules.madhhab].shortBn;

  const ruleFlags: string[] = [];

  // 1. Sahib-e-Nisab (Must give zakat)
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
      whySummary: `Net wealth exceeds ${
        rules.nisabStandard === 'silver' ? 'Silver' : 'Gold'
      } Nisab and 1 Hijri year (Hawl) is complete. Must pay 2.5%.`,
      whySummaryBn:
        'নিট সম্পদ নেসাবের সমান বা বেশি এবং ১ হিজরি বছর (হাওল) পূর্ণ হয়েছে। ২.৫% যাকাত ফরজ।',
      ruleFlags: ['Sahib-e-Nisab', 'Hawl Complete'],
    };
  }

  // 2. Owns Nisab (or above) -> Cannot receive Zakat under any circumstance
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
      ? `নেসাব পরিমাণ সম্পদ আছে, কিন্তু হাওল পূর্ণ হয়নি (আরও ${toBengaliDigits(
          hawl.daysRemaining
        )} দিন বাকি)। নেসাব মালিক হওয়ায় যাকাত গ্রহণযোগ্য নন।`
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

  // 3. Below Nisab: check disqualifiers
  if (
    rules.excludeImmediateFamily &&
    ['parent_grandparent', 'child_grandchild', 'spouse'].includes(person.relationToPayer)
  ) {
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
      whySummary: `Madhhab rule (${MADHHAB_DETAILS[rules.madhhab].shortEn}): Descendants of Banu Hashim / Sayyid cannot receive obligatory Zakat (give Sadaqah instead). Configurable in Settings.`,
      whySummaryBn: `মাজহাব বিধান (${madhhabNameBn}): বনু হাশিম / সৈয়দ বংশীয়দের যাকাত দেওয়া যায় না (নফল সদকা দেওয়া যাবে)। সেটিংস থেকে পরিবর্তনযোগ্য।`,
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
      whySummary: `Madhhab rule (${MADHHAB_DETAILS[rules.madhhab].shortEn}): Obligatory Zakat is restricted to Muslims (charity/Sadaqah is always encouraged). Configurable in Settings.`,
      whySummaryBn: `মাজহাব বিধান (${madhhabNameBn}): ফরজ যাকাত মুসলিমদের জন্য নির্ধারিত (নফল দান সর্বদা উৎসাহিত)। সেটিংস থেকে পরিবর্তনযোগ্য।`,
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
      whySummary:
        'Below Nisab, but not assigned to one of the 8 Qur’anic Asnaf categories (9:60).',
      whySummaryBn: 'নেসাবের নিচে, তবে কুরআনের (৯:৬০) ৮টি যাকাত খাতের কোনোটিতে অন্তর্ভুক্ত নন।',
      ruleFlags,
    };
  }

  // 4. Eligible to Receive (Mustahiq)
  const asnafMeta = ASNAF_CATEGORIES.find((a) => a.id === person.asnafCategory);
  const familySize = Math.max(1, person.familySize || 1);
  const perCapitaMonthly = cleanNonNegative(person.monthlyIncome) / familySize;
  const incomeFactor =
    perCapitaMonthly < 2500 ? 35 : perCapitaMonthly < 5000 ? 25 : perCapitaMonthly < 8000 ? 15 : 5;
  const debtRatio = debts > assets ? 20 : debts > 0 ? 10 : 0;
  const dependentFactor = Math.min(15, cleanNonNegative(person.dependents) * 3);
  const categoryBase = Math.round((asnafMeta?.defaultPriority ?? 70) * 0.3);
  const priorityScore = Math.min(
    99,
    Math.max(25, incomeFactor + debtRatio + dependentFactor + categoryBase)
  );

  const needLevel: EvaluatedPerson['needLevel'] =
    priorityScore >= 82
      ? 'Critical'
      : priorityScore >= 65
      ? 'High'
      : priorityScore >= 45
      ? 'Moderate'
      : 'Low';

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
    whySummaryBn: `সম্পদ নেসাবের নিচে এবং কুরআন (৯:৬০) অনুযায়ী '${
      asnafMeta?.nameBn
    }' খাতে যোগ্য। পরিবার ও ঋণের ভিত্তিতে অগ্রাধিকার স্কোর ${toBengaliDigits(priorityScore)}/১০০।`,
    ruleFlags,
  };
}
