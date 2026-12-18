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

/**
 * Extracts numeric Hijri parts using the built-in ICU Umm al-Qura calendar.
 * Falls back safely if an environment lacks `islamic-umalqura`.
 */
export function getHijriParts(date: Date, lang: Language = 'en'): HijriParts {
  try {
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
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
    // Approximate fallback using civil tabular Islamic epoch if ICU is unavailable
    const msPerDay = 86_400_000;
    const daysSinceEpoch = Math.floor(date.getTime() / msPerDay);
    const approxHijriDays = daysSinceEpoch + 492148;
    const year = Math.floor((30 * approxHijriDays + 10646) / 10631);
    const month = Math.min(12, Math.max(1, Math.ceil((approxHijriDays - Math.floor((10631 * year - 10646) / 30)) / 29.5)));
    const day = 1;
    const monthName = lang === 'bn' ? HIJRI_MONTHS_BN[month - 1] : HIJRI_MONTHS_EN[month - 1];
    return {
      year,
      month,
      day,
      monthName,
      formatted: lang === 'bn' ? `${toBengaliDigits(day)} ${monthName} ${toBengaliDigits(year)} হিজরি` : `${day} ${monthName} ${year} AH`,
    };
  }
}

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

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d, 12, 0, 0);
}

/**
 * Finds the exact Gregorian date corresponding to one Hijri lunar year
 * after `startDate` by scanning forward around +354 days and matching
 * Hijri (year + 1, month, day) in the Umm al-Qura calendar.
 */
export function addOneHijriYear(startDate: Date): Date {
  const startHijri = getHijriParts(startDate, 'en');
  const targetYear = startHijri.year + 1;
  const targetMonth = startHijri.month;
  const targetDay = Math.min(startHijri.day, 29); // handle 30-day months that may be 29 next year

  // A Hijri year is 354 or 355 days; scan 350..360 days from startDate
  for (let offset = 350; offset <= 360; offset++) {
    const candidate = new Date(startDate.getTime() + offset * 86_400_000);
    const h = getHijriParts(candidate, 'en');
    if (h.year === targetYear && h.month === targetMonth && h.day === startHijri.day) {
      return candidate;
    }
  }
  // If startDay was 30 and the next year's month only had 29 days, match day 29 or first of next month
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
 * Evaluates Hawl (1 Hijri lunar year) from the date wealth first reached Nisab.
 */
export function evaluateHawl(
  hawlStartDate: string,
  referenceDate: Date = new Date(),
  lang: Language = 'en'
): HawlEvaluation | null {
  if (!hawlStartDate) return null;
  const start = parseLocalDate(hawlStartDate);
  if (Number.isNaN(start.getTime())) return null;

  const ref = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate(), 12, 0, 0);
  const completion = addOneHijriYear(start);

  const msPerDay = 86_400_000;
  const totalHawlDays = Math.max(354, Math.round((completion.getTime() - start.getTime()) / msPerDay));
  const daysElapsed = Math.max(0, Math.round((ref.getTime() - start.getTime()) / msPerDay));
  const daysRemaining = Math.max(0, Math.round((completion.getTime() - ref.getTime()) / msPerDay));
  const isComplete = ref.getTime() >= completion.getTime();
  const isDueSoon = !isComplete && daysRemaining <= 30;
  const progressPercent = isComplete ? 100 : Math.min(99, Math.max(0, Math.round((daysElapsed / totalHawlDays) * 100)));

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
