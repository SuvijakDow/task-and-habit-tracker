export type ColorSchemeMode = 'light' | 'dark';
export type ThemeMode = 'light-solid' | 'light-gradient' | 'dark-solid' | 'dark-gradient';
export type GradientMode = ThemeMode;

export const DEFAULT_THEME_MODE: ThemeMode = 'light-gradient';
export const DEFAULT_GRADIENT_MODE: GradientMode = DEFAULT_THEME_MODE;

const THEME_STORAGE_KEY = 'app_gradient_mode';
export const THEME_CHANGE_EVENT = 'app-theme-change';

const THEME_META_COLOR: Record<ColorSchemeMode, string> = {
  light: '#1e1b3a',
  dark: '#d4caf6',
};

/**
 * Normalize legacy ('solid', 'gradient', 'light', 'dark') and current 4-theme identifiers
 * into a canonical ThemeMode ('light-solid' | 'light-gradient' | 'dark-solid' | 'dark-gradient').
 */
export const normalizeThemeMode = (value?: string | null): ThemeMode => {
  switch (value) {
    case 'light-solid':
    case 'light':
    case 'solid':
      return 'light-solid';
    case 'light-gradient':
    case 'gradient':
      return 'light-gradient';
    case 'dark-solid':
      return 'dark-solid';
    case 'dark-gradient':
    case 'dark':
      return 'dark-gradient';
    default:
      return DEFAULT_THEME_MODE;
  }
};

export const parseThemeMode = (
  mode?: string | null
): { colorScheme: ColorSchemeMode; gradientEnabled: boolean } => {
  const normalized = normalizeThemeMode(mode);
  return {
    colorScheme: normalized.startsWith('dark') ? 'dark' : 'light',
    gradientEnabled: normalized.endsWith('gradient'),
  };
};

export const composeThemeMode = (
  colorScheme: ColorSchemeMode,
  gradientEnabled: boolean
): ThemeMode => {
  if (colorScheme === 'dark') {
    return gradientEnabled ? 'dark-gradient' : 'dark-solid';
  }
  return gradientEnabled ? 'light-gradient' : 'light-solid';
};

export const getStoredGradientMode = (): ThemeMode => {
  if (typeof window === 'undefined') return DEFAULT_THEME_MODE;
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored) {
      return normalizeThemeMode(stored);
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_THEME_MODE;
};

export const getActiveThemeMode = (): ThemeMode => {
  if (typeof document === 'undefined') return DEFAULT_THEME_MODE;
  const scheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const gradient = document.documentElement.getAttribute('data-gradient') !== 'off';
  return composeThemeMode(scheme, gradient);
};

export const applyGradientMode = (
  mode: ThemeMode | 'solid' | 'gradient' | 'light' | 'dark',
  persist = true
): ThemeMode => {
  const validMode = normalizeThemeMode(mode);
  const { colorScheme, gradientEnabled } = parseThemeMode(validMode);

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.setAttribute('data-theme', colorScheme);
    root.setAttribute('data-gradient', gradientEnabled ? 'on' : 'off');
    // Keep legacy attribute synchronized for any backwards compatibility
    root.setAttribute('data-gradient-mode', gradientEnabled ? 'gradient' : 'solid');
    root.style.colorScheme = colorScheme;

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', THEME_META_COLOR[colorScheme]);
    }
  }
  if (persist && typeof window !== 'undefined') {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, validMode);
    } catch {
      // Ignore storage access errors
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: validMode }));
  }
  return validMode;
};
