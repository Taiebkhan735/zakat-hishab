import type { AsnafCategory, Currency, GoldKarat, Madhhab, NisabStandard } from '../types/zakat';

export const SILVER_NISAB_GRAMS = 612.36;
export const GOLD_NISAB_GRAMS = 87.48;
export const DEFAULT_ZAKAT_RATE = 0.025;
export const HAWL_WARNING_DAYS = 30;
export const USHR_NATURAL_RATE = 0.1;
export const USHR_IRRIGATION_RATE = 0.05;
export const MAX_MONETARY_INPUT = 1_000_000_000_000; // 1 Trillion cap to prevent overflow
export const TABLE_PAGE_SIZE = 25;
export const DHAKA_TIMEZONE = 'Asia/Dhaka';

export const GOLD_KARAT_PURITY: Record<GoldKarat, number> = {
  24: 1,
  22: 22 / 24,
  21: 21 / 24,
  18: 18 / 24,
};

export const CURRENCY_META: Record<
  Currency,
  { symbol: string; code: Currency; labelEn: string; labelBn: string }
> = {
  BDT: { symbol: '৳', code: 'BDT', labelEn: 'BDT (৳)', labelBn: 'টাকা (৳)' },
  USD: { symbol: '$', code: 'USD', labelEn: 'USD ($)', labelBn: 'ডলার ($)' },
  SAR: { symbol: '﷼', code: 'SAR', labelEn: 'SAR (﷼)', labelBn: 'রিয়াল (﷼)' },
};

export const PAYMENT_METHODS = [
  { id: 'Cash' as const, labelEn: 'Cash', labelBn: 'নগদ' },
  { id: 'bKash / Nagad' as const, labelEn: 'bKash / Nagad', labelBn: 'বিকাশ / নগদ' },
  { id: 'Bank Transfer' as const, labelEn: 'Bank Transfer', labelBn: 'ব্যাংক ট্রান্সফার' },
  { id: 'In-Kind' as const, labelEn: 'In-Kind (Food/Goods)', labelBn: 'পণ্য সহায়তা' },
];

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
    shortEn: string;
    shortBn: string;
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
    shortEn: 'Hanafi',
    shortBn: 'হানাফি',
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
    shortEn: "Shafi'i",
    shortBn: 'শাফেয়ি',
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
    shortEn: 'Maliki',
    shortBn: 'মালিকি',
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
    shortEn: 'Hanbali',
    shortBn: 'হাম্বলি',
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
