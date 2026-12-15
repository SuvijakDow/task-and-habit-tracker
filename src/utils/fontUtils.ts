export interface FontOption {
  id: string;
  name: string;
  nameThai: string;
  fontFamily: string;
  googleFontQuery: string;
  previewText: string;
  category: string;
}

export type FontWeightMode = 'light' | 'balanced' | 'bold';
export type LetterSpacingMode = 'tight' | 'normal' | 'relaxed' | 'wide';

export const FONT_WEIGHT_OPTIONS: Array<{
  id: FontWeightMode;
  label: string;
  hint: string;
}> = [
  { id: 'light', label: 'Light', hint: 'โปร่ง เบาตา' },
  { id: 'balanced', label: 'Balanced', hint: 'สมดุล (แนะนำ)' },
  { id: 'bold', label: 'Crisp Bold', hint: 'คมชัด เน้นหนา' },
];

export const LETTER_SPACING_OPTIONS: Array<{
  id: LetterSpacingMode;
  label: string;
  hint: string;
}> = [
  { id: 'tight', label: 'Tight', hint: 'ชิดกระชับ' },
  { id: 'normal', label: 'Normal', hint: 'พอดีคำ' },
  { id: 'relaxed', label: 'Relaxed', hint: 'โปร่งสบาย' },
  { id: 'wide', label: 'Wide', hint: 'กว้างโล่งตา' },
];

export const APP_FONTS: FontOption[] = [
  {
    id: 'bai_jamjuree',
    name: 'Bai Jamjuree',
    nameThai: 'ใบจามจุรี',
    fontFamily: "'Bai Jamjuree', sans-serif",
    googleFontQuery: 'Bai+Jamjuree:wght@300;400;500;600;700',
    previewText: 'ประชุมเครียดจนสมองไหลแต่บอกไหวเพราะใจเกเร',
    category: 'Modern Tech',
  },
  {
    id: 'ibm_plex_sans_thai',
    name: 'IBM Plex Sans Thai',
    nameThai: 'ไอบีเอ็ม เพล็กซ์',
    fontFamily: "'IBM Plex Sans Thai', sans-serif",
    googleFontQuery: 'IBM+Plex+Sans+Thai:wght@300;400;500;600;700',
    previewText: 'อ่านหนังสือสอบครบทุกบทแต่เข้าห้องสอบแล้วลืมหมด',
    category: 'Clean UI & Tech',
  },
  {
    id: 'sarabun',
    name: 'Sarabun',
    nameThai: 'สารบรรณ',
    fontFamily: "'Sarabun', sans-serif",
    googleFontQuery: 'Sarabun:wght@300;400;500;600;700;800',
    previewText: 'วิธีแก้ง่วงที่ดีที่สุดคือการนอน',
    category: 'Formal & Clean',
  },
  {
    id: 'prompt',
    name: 'Prompt',
    nameThai: 'พร้อม',
    fontFamily: "'Prompt', sans-serif",
    googleFontQuery: 'Prompt:wght@300;400;500;600;700;800',
    previewText: 'แก้โค้ดระบบด้วยการสวดมนต์ศักดิ์สิทธิ์ผิดที่ไฟลุก',
    category: 'Sleek Sans-Serif',
  },
  {
    id: 'kanit',
    name: 'Kanit',
    nameThai: 'คนิต',
    fontFamily: "'Kanit', sans-serif",
    googleFontQuery: 'Kanit:wght@300;400;500;600;700;800',
    previewText: 'คิดแคมเปญพันล้านแต่เงินในบัญชีมีแค่หลักพัน',
    category: 'Bold Geometric',
  },
  {
    id: 'pridi',
    name: 'Pridi',
    nameThai: 'ปรีดี',
    fontFamily: "'Pridi', sans-serif",
    googleFontQuery: 'Pridi:wght@300;400;500;600;700',
    previewText: 'ตามงานด่วนด้วยจิตสัมผัสแต่ปลายสายชัตดาวน์หนี',
    category: 'Warm Slab Serif',
  },
  {
    id: 'chakra_petch',
    name: 'Chakra Petch',
    nameThai: 'จักรเพชร',
    fontFamily: "'Chakra Petch', sans-serif",
    googleFontQuery: 'Chakra+Petch:wght@300;400;500;600;700',
    previewText: 'พรีเซนต์งานอย่างมาดนิ่งแต่ข้างหลังวิ่งกรีดร้อง',
    category: 'Futuristic Tech',
  },
  {
    id: 'mitr',
    name: 'Mitr',
    nameThai: 'มิตร',
    fontFamily: "'Mitr', sans-serif",
    googleFontQuery: 'Mitr:wght@300;400;500;600;700',
    previewText: 'เคาะดีลใหญ่ด้วยการเป่ายิงฉุบใครแพ้คุมงาน',
    category: 'Soft Rounded',
  },
  {
    id: 'krub',
    name: 'Krub',
    nameThai: 'ครับ',
    fontFamily: "'Krub', sans-serif",
    googleFontQuery: 'Krub:wght@300;400;500;600;700',
    previewText: 'เคลียร์กองเอกสารด้วยการโยนทิ้งแล้ววิ่งไปนอน',
    category: 'Curved Modern',
  },
  {
    id: 'inter',
    name: 'Inter',
    nameThai: 'อินเตอร์',
    fontFamily: "'Inter', sans-serif",
    googleFontQuery: 'Inter:wght@300;400;500;600;700;800',
    previewText: 'If one man can do, let him do.',
    category: 'International Minimal',
  },
  {
    id: 'outfit',
    name: 'Outfit',
    nameThai: 'เอาต์ฟิต',
    fontFamily: "'Outfit', sans-serif",
    googleFontQuery: 'Outfit:wght@300;400;500;600;700;800',
    previewText: 'Hustling all day but still not done yet.',
    category: 'Modern Sans-Serif',
  },
];

export const DEFAULT_FONT_ID = 'ibm_plex_sans_thai';
export const DEFAULT_FONT_WEIGHT_MODE: FontWeightMode = 'light';
export const DEFAULT_LETTER_SPACING_MODE: LetterSpacingMode = 'tight';

const FONT_WEIGHT_STORAGE_KEY = 'app_font_weight_mode';
const LETTER_SPACING_STORAGE_KEY = 'app_letter_spacing_mode';
const VALID_FONT_WEIGHTS = new Set<FontWeightMode>(['light', 'balanced', 'bold']);
const VALID_LETTER_SPACINGS = new Set<LetterSpacingMode>(['tight', 'normal', 'relaxed', 'wide']);

export const getStoredFontId = (): string => {
  if (typeof window === 'undefined') return DEFAULT_FONT_ID;
  return localStorage.getItem('app_master_font') || DEFAULT_FONT_ID;
};

export const getStoredFontWeightMode = (): FontWeightMode => {
  if (typeof window === 'undefined') return DEFAULT_FONT_WEIGHT_MODE;
  const raw = localStorage.getItem(FONT_WEIGHT_STORAGE_KEY);
  return raw && VALID_FONT_WEIGHTS.has(raw as FontWeightMode)
    ? (raw as FontWeightMode)
    : DEFAULT_FONT_WEIGHT_MODE;
};

export const getStoredLetterSpacingMode = (): LetterSpacingMode => {
  if (typeof window === 'undefined') return DEFAULT_LETTER_SPACING_MODE;
  const raw = localStorage.getItem(LETTER_SPACING_STORAGE_KEY);
  return raw && VALID_LETTER_SPACINGS.has(raw as LetterSpacingMode)
    ? (raw as LetterSpacingMode)
    : DEFAULT_LETTER_SPACING_MODE;
};

export const applyAppFont = (fontId: string, persist = true) => {
  const font =
    APP_FONTS.find((f) => f.id === fontId) || APP_FONTS.find((f) => f.id === DEFAULT_FONT_ID)!;

  const linkId = 'app-master-font-link';
  let fontLink = document.getElementById(linkId) as HTMLLinkElement | null;
  if (!fontLink) {
    fontLink = document.createElement('link');
    fontLink.id = linkId;
    fontLink.rel = 'stylesheet';
    document.head.appendChild(fontLink);
  }
  const href = `https://fonts.googleapis.com/css2?family=${font.googleFontQuery}&display=swap`;
  if (fontLink.href !== href) {
    fontLink.href = href;
  }

  document.documentElement.style.setProperty('--font-master', font.fontFamily);
  document.body.style.fontFamily = font.fontFamily;

  if (persist) {
    localStorage.setItem('app_master_font', font.id);
  }
};

export const applyFontWeightMode = (
  mode?: string | null,
  persist = true
): FontWeightMode => {
  const resolved: FontWeightMode =
    mode && VALID_FONT_WEIGHTS.has(mode as FontWeightMode)
      ? (mode as FontWeightMode)
      : DEFAULT_FONT_WEIGHT_MODE;

  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-font-weight', resolved);
  }
  if (persist && typeof window !== 'undefined') {
    localStorage.setItem(FONT_WEIGHT_STORAGE_KEY, resolved);
  }
  return resolved;
};

export const applyLetterSpacingMode = (
  mode?: string | null,
  persist = true
): LetterSpacingMode => {
  const resolved: LetterSpacingMode =
    mode && VALID_LETTER_SPACINGS.has(mode as LetterSpacingMode)
      ? (mode as LetterSpacingMode)
      : DEFAULT_LETTER_SPACING_MODE;

  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-letter-spacing', resolved);
  }
  if (persist && typeof window !== 'undefined') {
    localStorage.setItem(LETTER_SPACING_STORAGE_KEY, resolved);
  }
  return resolved;
};

export const preloadAllAppFonts = () => {
  if (typeof window === 'undefined') return;
  const linkId = 'app-all-fonts-preload';
  if (document.getElementById(linkId)) return;

  const fontQueries = APP_FONTS.map((f) => `family=${f.googleFontQuery}`).join('&');
  const link = document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${fontQueries}&display=swap`;
  document.head.appendChild(link);
};
