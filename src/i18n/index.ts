import { AppLanguage, Translations } from './types';
import { en } from './en';
import { th } from './th';
import { toLocalDate } from '@/utils/dateUtils';

export type { AppLanguage, Translations };

const STORAGE_KEY = 'app_language';
export const LANGUAGE_CHANGE_EVENT = 'app-language-change';

export const DICTIONARIES: Record<AppLanguage, Translations> = { en, th };

export const WEEKDAY_SHORT_BY_LANG: Record<AppLanguage, readonly string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  th: ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'],
};

export const WEEKDAY_SINGLE_BY_LANG: Record<AppLanguage, readonly string[]> = {
  en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  th: ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'],
};

export const WEEKDAY_FULL_BY_LANG: Record<AppLanguage, readonly string[]> = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  th: ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'],
};

export const MONTH_SHORT_BY_LANG: Record<AppLanguage, readonly string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  th: ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'],
};

export const MONTH_FULL_BY_LANG: Record<AppLanguage, readonly string[]> = {
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  th: [
    'มกราคม',
    'กุมภาพันธ์',
    'มีนาคม',
    'เมษายน',
    'พฤษภาคม',
    'มิถุนายน',
    'กรกฎาคม',
    'สิงหาคม',
    'กันยายน',
    'ตุลาคม',
    'พฤศจิกายน',
    'ธันวาคม',
  ],
};

export const isValidLanguage = (value: unknown): value is AppLanguage =>
  value === 'en' || value === 'th';

export const DEFAULT_LANGUAGE: AppLanguage = 'th';

export const getStoredLanguage = (): AppLanguage => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (isValidLanguage(raw)) return raw;
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_LANGUAGE;
};

export const applyAppLanguage = (lang: AppLanguage, persist = true): void => {
  const valid: AppLanguage = isValidLanguage(lang) ? lang : DEFAULT_LANGUAGE;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = valid;
  }
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, valid);
    } catch {
      // Ignore storage access errors
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<AppLanguage>(LANGUAGE_CHANGE_EVENT, { detail: valid }));
  }
};

/** Format e.g. "14 Dec" (en) / "14 ธ.ค." (th) */
export const formatDayMonth = (dateInput: Date | string | null | undefined, lang: AppLanguage): string => {
  const d = toLocalDate(dateInput);
  if (!d) return '';
  return `${d.getDate()} ${MONTH_SHORT_BY_LANG[lang][d.getMonth()]}`;
};

/** Format with AD year e.g. "14 Dec 2026" (en) / "14 ธ.ค. 2026" (th) */
export const formatDayMonthYear = (
  dateInput: Date | string | null | undefined,
  lang: AppLanguage
): string => {
  const d = toLocalDate(dateInput);
  if (!d) return '';
  return `${d.getDate()} ${MONTH_SHORT_BY_LANG[lang][d.getMonth()]} ${d.getFullYear()}`;
};

/** Format e.g. "Mon, 14 Dec" (en) / "จ. 14 ธ.ค." (th) */
export const formatWeekdayDayMonth = (
  dateInput: Date | string | null | undefined,
  lang: AppLanguage
): string => {
  const d = toLocalDate(dateInput);
  if (!d) return '';
  const wd = WEEKDAY_SHORT_BY_LANG[lang][d.getDay()];
  const m = MONTH_SHORT_BY_LANG[lang][d.getMonth()];
  return lang === 'th' ? `${wd} ${d.getDate()} ${m}` : `${wd}, ${d.getDate()} ${m}`;
};

/** Format e.g. "Mon, 14 Dec 2026" (en) / "จ. 14 ธ.ค. 2026" (th) */
export const formatWeekdayDayMonthYear = (
  dateInput: Date | string | null | undefined,
  lang: AppLanguage
): string => {
  const d = toLocalDate(dateInput);
  if (!d) return '';
  const wd = WEEKDAY_SHORT_BY_LANG[lang][d.getDay()];
  const m = MONTH_SHORT_BY_LANG[lang][d.getMonth()];
  return lang === 'th'
    ? `${wd} ${d.getDate()} ${m} ${d.getFullYear()}`
    : `${wd}, ${d.getDate()} ${m} ${d.getFullYear()}`;
};

/** Format e.g. "Monday, Dec 14, 2026" (en) / "วันจันทร์ที่ 14 ธ.ค. 2026" (th) */
export const formatFullWeekdayDate = (
  dateInput: Date | string | null | undefined,
  lang: AppLanguage
): string => {
  const d = toLocalDate(dateInput);
  if (!d) return '';
  const wd = WEEKDAY_FULL_BY_LANG[lang][d.getDay()];
  const m = MONTH_SHORT_BY_LANG[lang][d.getMonth()];
  return lang === 'th'
    ? `วัน${wd}ที่ ${d.getDate()} ${m} ${d.getFullYear()}`
    : `${wd}, ${m} ${d.getDate()}, ${d.getFullYear()}`;
};

/** Format e.g. "December 2026" (en) / "ธันวาคม 2026" (th) */
export const formatMonthYear = (
  dateInput: Date | string | null | undefined,
  lang: AppLanguage
): string => {
  const d = toLocalDate(dateInput);
  if (!d) return '';
  return `${MONTH_FULL_BY_LANG[lang][d.getMonth()]} ${d.getFullYear()}`;
};

/** Short due date: omits year if current year */
export const formatShortDueDateLocalized = (
  dateInput: Date | string | null | undefined,
  lang: AppLanguage
): string => {
  const d = toLocalDate(dateInput);
  if (!d) return '';
  const currentYear = new Date().getFullYear();
  return d.getFullYear() === currentYear ? formatDayMonth(d, lang) : formatDayMonthYear(d, lang);
};

/** Scheduled weekday summary: "Every day" / "ทุกวัน" or "Mon, Sat" / "จ., ส." */
export const formatScheduledDaysLocalized = (days: number[] | undefined, lang: AppLanguage): string => {
  if (!days || days.length === 0 || days.length === 7) {
    return DICTIONARIES[lang].habits.everyDay;
  }
  const labels = WEEKDAY_SHORT_BY_LANG[lang];
  return [...days]
    .sort((a, b) => a - b)
    .map((d) => labels[d])
    .join(', ');
};

/** Localized deadline status text */
export const getLocalizedDeadlineLabel = (
  diffDays: number,
  lang: AppLanguage,
  short = false
): string => {
  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    if (lang === 'th') return `เลยมา ${abs} วัน`;
    return short ? `${abs}d overdue` : `Overdue by ${abs} day${abs === 1 ? '' : 's'}`;
  }
  if (diffDays === 0) {
    return lang === 'th' ? 'ครบกำหนดวันนี้' : 'Due today';
  }
  if (lang === 'th') return `อีก ${diffDays} วัน`;
  return short ? `${diffDays}d left` : `${diffDays} day${diffDays === 1 ? '' : 's'} left`;
};
