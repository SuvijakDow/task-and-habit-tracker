export interface Subtask {
  id: string;
  title: string;
  isCompleted: boolean;
  dueDate?: string | null; // Optional ISO date string 'YYYY-MM-DD'
}

export interface TaskLinkChip {
  url: string;
  label?: string;
  icon?: string;
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  setId?: string; // Id of the TaskPreset it belongs to
  dueDate: Date | null;
  isCompleted: boolean;
  isStarred?: boolean;
  subtasks?: Subtask[];
  linkChip?: TaskLinkChip;
  linkChips?: TaskLinkChip[];
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskPreset {
  id: string;
  userId: string;
  name: string;
  color?: string;
  isActive: boolean;
  order?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Category {
  id: string;
  userId: string;
  name: string;
  color: string; // Hex color code, e.g. '#A78BFA'
  order?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface HabitSet {
  id: string;
  userId: string;
  name: string;
  color?: string;
  isActive: boolean;
  order?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TimeSlot {
  startTime: string; // HH:MM format, e.g. '09:00'
  endTime: string;   // HH:MM format, e.g. '10:00'
}

export type CustomSchedule = Record<number, TimeSlot[]>; // Map dayOfWeek (0-6) -> TimeSlot[]

export interface RoutineHabitConfig {
  scheduledDays: number[]; // 0-6 (Sun-Sat) for this routine
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  customSchedule?: CustomSchedule;
  targetValue?: number;
  targetUnit?: string;
}

export interface DailyHabit {
  id: string;
  userId: string;
  title: string;
  completedDates: string[]; // ISO format: 'YYYY-MM-DD'
  scheduledDays: number[]; // 0-6 (Sun-Sat), defaults to [0,1,2,3,4,5,6] if not set
  startTime: string; // HH:MM format, e.g. '09:00'
  endTime: string; // HH:MM format, e.g. '10:00'
  customSchedule?: CustomSchedule; // Optional per-day multi-time-slot schedule
  color?: string; // Hex color string, e.g. '#F87171'
  setId?: string; // Legacy Id of the HabitSet it belongs to
  setIds?: string[]; // Array of HabitSet IDs it belongs to (multi-routine support)
  routineConfigs?: Record<string, RoutineHabitConfig>; // Per-routine schedule & target overrides
  order?: number; // For drag-drop reordering
  trackingStartDate?: Date; // Date when tracking started or was last reset
  targetValue?: number; // Quantitative target goal value e.g. 5
  targetUnit?: string; // Target unit e.g. 'videos', 'pages', 'mins'
  dailyProgress?: Record<string, number>; // Date string YYYY-MM-DD -> logged progress value
  dailyTargets?: Record<string, number>; // Date string YYYY-MM-DD -> targetValue snapshot on that day
  notScheduledDates?: string[]; // ISO format: 'YYYY-MM-DD' dates explicitly marked not scheduled
  linkChip?: TaskLinkChip;
  linkChips?: TaskLinkChip[];
  createdAt: Date;
  updatedAt: Date;
}

export const getHabitSetIds = (habit: Partial<DailyHabit>): string[] => {
  if (Array.isArray(habit.setIds) && habit.setIds.length > 0) {
    return habit.setIds;
  }
  if (typeof habit.setId === 'string' && habit.setId.trim()) {
    return [habit.setId];
  }
  return [];
};

/**
 * Sort Periods (TaskPreset) or Routines (HabitSet) by explicit user order first,
 * falling back cleanly to creation order (oldest first) so newly created items append at the end.
 */
export const sortByCreationAndOrder = <
  T extends { id: string; order?: number; createdAt?: Date | string | number }
>(
  items: T[]
): T[] => {
  const toTimestamp = (val?: Date | string | number): number => {
    if (!val) return 0;
    if (val instanceof Date) return Number.isNaN(val.getTime()) ? 0 : val.getTime();
    const parsed = new Date(val).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  };

  return [...items].sort((a, b) => {
    const hasOrderA = typeof a.order === 'number' && Number.isFinite(a.order);
    const hasOrderB = typeof b.order === 'number' && Number.isFinite(b.order);
    if (hasOrderA && hasOrderB && a.order !== b.order) {
      return a.order! - b.order!;
    }
    if (hasOrderA !== hasOrderB) {
      return hasOrderA ? -1 : 1;
    }
    const timeDiff = toTimestamp(a.createdAt) - toTimestamp(b.createdAt);
    if (timeDiff !== 0) return timeDiff;
    return a.id.localeCompare(b.id);
  });
};

/**
 * Sanitize a single link chip so Firestore never receives empty URLs or `undefined` properties.
 */
export const sanitizeTaskLinkChip = (raw: unknown): TaskLinkChip | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  const candidate = raw as Record<string, unknown>;
  const url = typeof candidate.url === 'string' ? candidate.url.trim() : '';
  if (!url) return undefined;

  const chip: TaskLinkChip = { url };
  if (typeof candidate.label === 'string' && candidate.label.trim()) {
    chip.label = candidate.label.trim();
  }
  if (typeof candidate.icon === 'string' && candidate.icon.trim()) {
    chip.icon = candidate.icon.trim();
  }
  return chip;
};

/**
 * Normalize an array of linkChips (falling back to legacy single `linkChip`) while deduplicating URLs.
 */
export const normalizeTaskLinkChips = (
  rawChips?: unknown,
  legacyChip?: unknown
): TaskLinkChip[] => {
  const result: TaskLinkChip[] = [];
  const seen = new Set<string>();

  const pushUnique = (raw: unknown) => {
    const clean = sanitizeTaskLinkChip(raw);
    if (!clean) return;
    const key = clean.url.trim().toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };

  if (Array.isArray(rawChips)) {
    rawChips.forEach(pushUnique);
  }
  if (result.length === 0 && legacyChip) {
    pushUnique(legacyChip);
  }
  return result;
};

/**
 * Read all link chips from a Task or DailyHabit (supports both `linkChips[]` and legacy `linkChip`).
 */
export const getTaskLinkChips = (
  item?: { linkChips?: TaskLinkChip[]; linkChip?: TaskLinkChip } | null
): TaskLinkChip[] => {
  if (!item) return [];
  return normalizeTaskLinkChips(item.linkChips, item.linkChip);
};

/**
 * Merge multiple link chip lists into one unique ordered list (first occurrence wins on same URL).
 */
export const mergeTaskLinkChips = (
  ...lists: Array<TaskLinkChip[] | undefined>
): TaskLinkChip[] => {
  const merged: TaskLinkChip[] = [];
  const seen = new Set<string>();
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const raw of list) {
      const clean = sanitizeTaskLinkChip(raw);
      if (!clean) continue;
      const key = clean.url.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(clean);
    }
  }
  return merged;
};

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  language?: 'en' | 'th';
  selectedFont?: string;
  fontWeightMode?: 'light' | 'balanced' | 'bold';
  letterSpacingMode?: 'tight' | 'normal' | 'relaxed' | 'wide';
  gradientMode?: 'light-solid' | 'light-gradient' | 'dark-solid' | 'dark-gradient';
  soundTheme?: 'bubble' | 'crisp' | 'arcade' | 'off';
  soundVolume?: number;
  createdAt: Date;
  updatedAt: Date;
}
