import { DailyHabit } from '@/types';
import { COLOR_HEX_REGEX, PASTEL_HABIT_COLORS } from '@/constants/colors';

export const isValidHexColor = (value: string): boolean => COLOR_HEX_REGEX.test(value);

export const hexToRgba = (hex: string, alpha: number): string => {
  if (!isValidHexColor(hex)) {
    return `rgba(196, 181, 253, ${alpha})`;
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

/**
 * Returns a theme-adaptive high-contrast foreground color derived from the category hex.
 * Uses CSS color-mix with theme tokens (--cat-text-weight / --cat-text-mix) so category pills
 * stay crisp on light/glass surfaces AND luminous on dark surfaces without React re-renders.
 */
export const getReadableCategoryTextColor = (hex: string): string => {
  if (!isValidHexColor(hex)) {
    return 'var(--text-secondary, #374151)';
  }
  return `color-mix(in srgb, ${hex} var(--cat-text-weight, 48%), var(--cat-text-mix, #0f172a))`;
};

export const getHabitColorHex = (habit: DailyHabit, habits: DailyHabit[]): string => {
  if (habit.color && habit.color.startsWith('#')) {
    return habit.color;
  }
  const index = habits.findIndex((h) => h.id === habit.id);
  return PASTEL_HABIT_COLORS[(index >= 0 ? index : 0) % PASTEL_HABIT_COLORS.length];
};
