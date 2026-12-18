import { DHAKA_TIMEZONE, HAWL_WARNING_DAYS } from '../constants/zakat';
import type { HawlEvaluation, Language } from '../types/zakat';

export interface HijriParts {
  year: number;
  month: number;
  day: number;
  monthName: string;
  formatted: string;
}

const HIJRI_MONTHS_EN = [
  'Muharram',
  'Safar',
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  'Jumada al-Ula',
  'Jumada al-Thani',
  'Rajab',
  "Sha'ban",
  'Ramadan',
  'Shawwal',
  "Dhu al-Qi'dah",
  'Dhu al-Hijjah',
];

const HIJRI_MONTHS_BN = [
  'মুহররম',
  'সফর',
  'রবিউল আউয়াল',
  'রবিউস সানি',
  'জুমাদাল উলা',
  'জুমাদাস সানি',
  'রজব',
  'শাবান',
  'রমজান',
  'শাওয়াল',
  'জিলকদ',
  'জিলহজ',
];

export function toBengaliDigits(value: number | string): string {
  const map: Record<string, string> = {
    '0': '০',
    '1': '১',
    '2': '২',
    '3': '৩',
    '4': '৪',
    '5': '৫',
    '6': '৬',
    '7': '৭',
    '8': '৮',
    '9': '৯',
  };
  return String(value).replace(/\d/g, (d) => map[d] ?? d);
}

/**
 * Returns the YYYY-MM-DD calendar date in Asia/Dhaka regardless of browser timezone.
 */
export function getDhakaIsoDate(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: DHAKA_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return formatIsoDate(date);
  }
}

/**
 * Returns a Date normalized to noon UTC for the Asia/Dhaka calendar date,
 * eliminating off-by-one-day DST or local-timezone drift.
 */
export function getDhakaTodayNoon(now: Date = new Date()): Date {
  return parseIsoDateNoon(getDhakaIsoDate(now));
}

export function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses YYYY-MM-DD strictly at 12:00 UTC so date arithmetic & Intl formatting never shift days.
 */
export function parseIsoDateNoon(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return new Date(NaN);
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return new Date(NaN);
  }
  return dt;
}

export function formatGregorianDate(dateStr: string, lang: Language = 'en'): string {
  const dt = parseIsoDateNoon(dateStr);
  if (Number.isNaN(dt.getTime())) return dateStr;
  const formatted = new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(dt);
  return lang === 'bn' ? toBengaliDigits(formatted) : formatted;
}

/**
 * Extracts numeric Hijri parts using the built-in ICU Umm al-Qura calendar.
 * Evaluates in UTC at noon so calendar date matches the exact YYYY-MM-DD date.
 */
export function getHijriParts(date: Date, lang: Language = 'en'): HijriParts {
  try {
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const parts = formatter.formatToParts(date);
    const day = Number(parts.find((p) => p.type === 'day')?.value || 1);
    const month = Number(parts.find((p) => p.type === 'month')?.value || 1);
    const yearRaw = parts.find((p) => p.type === 'year')?.value || '1448';
    const year = Number(yearRaw.replace(/\D/g, '')) || 1448;

    const monthName =
      lang === 'bn'
        ? HIJRI_MONTHS_BN[(month - 1 + 12) % 12]
        : HIJRI_MONTHS_EN[(month - 1 + 12) % 12];

    const formatted =
      lang === 'bn'
        ? `${toBengaliDigits(day)} ${monthName} ${toBengaliDigits(year)} হিজরি`
        : `${day} ${monthName} ${year} AH`;

    return { year, month, day, monthName, formatted };
  } catch {
    const msPerDay = 86_400_000;
    const daysSinceEpoch = Math.floor(date.getTime() / msPerDay);
    const approxHijriDays = daysSinceEpoch + 492148;
    const year = Math.floor((30 * approxHijriDays + 10646) / 10631);
    const month = Math.min(
      12,
      Math.max(1, Math.ceil((approxHijriDays - Math.floor((10631 * year - 10646) / 30)) / 29.5))
    );
    const day = 1;
    const monthName = lang === 'bn' ? HIJRI_MONTHS_BN[month - 1] : HIJRI_MONTHS_EN[month - 1];
    return {
      year,
      month,
      day,
      monthName,
      formatted:
        lang === 'bn'
          ? `${toBengaliDigits(day)} ${monthName} ${toBengaliDigits(year)} হিজরি`
          : `${day} ${monthName} ${year} AH`,
    };
  }
}

/**
 * Finds the exact Gregorian date corresponding to one Hijri lunar year (354 or 355 days)
 * after `startDate` by scanning forward and matching Hijri (year + 1, month, day).
 */
export function addOneHijriYear(startDate: Date): Date {
  const startHijri = getHijriParts(startDate, 'en');
  const targetYear = startHijri.year + 1;
  const targetMonth = startHijri.month;
  const targetDay = Math.min(startHijri.day, 29);

  for (let offset = 350; offset <= 360; offset++) {
    const candidate = new Date(startDate.getTime() + offset * 86_400_000);
    const h = getHijriParts(candidate, 'en');
    if (h.year === targetYear && h.month === targetMonth && h.day === startHijri.day) {
      return candidate;
    }
  }
  for (let offset = 350; offset <= 360; offset++) {
    const candidate = new Date(startDate.getTime() + offset * 86_400_000);
    const h = getHijriParts(candidate, 'en');
    if (h.year === targetYear && h.month === targetMonth && h.day === targetDay) {
      return candidate;
    }
  }
  return new Date(startDate.getTime() + 354 * 86_400_000);
}

/**
 * Evaluates Hawl (1 Hijri lunar year) from the YYYY-MM-DD date wealth first reached Nisab.
 * Defaults reference date to today in Asia/Dhaka.
 */
export function evaluateHawl(
  hawlStartDate: string,
  referenceDate: Date = getDhakaTodayNoon(),
  lang: Language = 'en'
): HawlEvaluation | null {
  if (!hawlStartDate) return null;
  const start = parseIsoDateNoon(hawlStartDate);
  if (Number.isNaN(start.getTime())) return null;

  const ref = parseIsoDateNoon(formatIsoDate(referenceDate));
  if (Number.isNaN(ref.getTime())) return null;

  const completion = addOneHijriYear(start);
  const msPerDay = 86_400_000;
  const totalHawlDays = Math.max(354, Math.round((completion.getTime() - start.getTime()) / msPerDay));
  const daysElapsed = Math.max(0, Math.round((ref.getTime() - start.getTime()) / msPerDay));
  const daysRemaining = Math.max(0, Math.round((completion.getTime() - ref.getTime()) / msPerDay));
  const isComplete = ref.getTime() >= completion.getTime();
  const isDueSoon = !isComplete && daysRemaining <= HAWL_WARNING_DAYS;
  const progressPercent = isComplete
    ? 100
    : Math.min(99, Math.max(0, Math.round((daysElapsed / totalHawlDays) * 100)));

  return {
    startDateGregorian: formatIsoDate(start),
    startHijriFormatted: getHijriParts(start, lang).formatted,
    completionDateGregorian: formatIsoDate(completion),
    completionHijriFormatted: getHijriParts(completion, lang).formatted,
    daysElapsed,
    daysRemaining,
    totalHawlDays,
    isComplete,
    isDueSoon,
    progressPercent,
  };
}
