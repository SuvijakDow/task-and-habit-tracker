import { DailyHabit } from '@/types';
import { ALL_WEEKDAYS } from '@/constants/defaults';
import { WEEKDAY_SHORT_LABELS } from '@/constants/calendar';
import { formatToDateString, parseToDate, toLocalDate } from '@/utils/dateUtils';

/**
 * Determine the true effective start date for a habit by taking the earliest of:
 * - trackingStartDate (or createdAt)
 * - earliest recorded date in completedDates
 * - earliest recorded date with positive value in dailyProgress
 * Ensures merged, backfilled, or restored history dates are never truncated by a newer trackingStartDate.
 */
export const getEffectiveHabitStartDate = (habit: DailyHabit): Date => {
  const candidates: number[] = [];

  const baseDate = toLocalDate(habit.trackingStartDate || habit.createdAt);
  if (baseDate) {
    const midnight = new Date(baseDate);
    midnight.setHours(0, 0, 0, 0);
    candidates.push(midnight.getTime());
  }

  if (Array.isArray(habit.completedDates)) {
    for (const dateStr of habit.completedDates) {
      if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        const d = parseToDate(dateStr);
        if (!isNaN(d.getTime())) {
          d.setHours(0, 0, 0, 0);
          candidates.push(d.getTime());
        }
      }
    }
  }

  if (habit.dailyProgress && typeof habit.dailyProgress === 'object') {
    for (const [dateStr, val] of Object.entries(habit.dailyProgress)) {
      if (Number(val) > 0 && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        const d = parseToDate(dateStr);
        if (!isNaN(d.getTime())) {
          d.setHours(0, 0, 0, 0);
          candidates.push(d.getTime());
        }
      }
    }
  }

  if (candidates.length === 0) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }

  return new Date(Math.min(...candidates));
};

export interface HabitComputedMetrics {
  streak: number;
  bestStreak: number;
  totalCompletions: number;
  consistency: number;
  isDueToday: boolean;
  isCompletedToday: boolean;
  todayRatio: number;
  totalDaysTracked: number;
  startDateObj: Date;
}

export interface DailyTrendPoint {
  dateStr: string;
  dayLabel: string;
  shortDate: string;
  dayNumber: number;
  dayOfWeek: number;
  isToday: boolean;
  completedScore: number;
  scheduledCount: number;
  rate: number; // 0-100, or -1 if no habits were scheduled
}

export interface WeekdayPerformancePoint {
  dayIndex: number;
  label: string;
  completedScore: number;
  scheduledCount: number;
  rate: number; // 0-100, or -1 if never scheduled
}

const getEffectiveTargetForDate = (
  dateStr: string,
  defaultTargetValue?: number,
  dailyTargets?: Record<string, number>
): number | undefined => {
  const snap = dailyTargets?.[dateStr];
  if (typeof snap === 'number' && snap > 0) return snap;
  return defaultTargetValue && defaultTargetValue > 0 ? defaultTargetValue : undefined;
};

const getProgressRatioForDate = (
  dateStr: string,
  completedSet: Set<string>,
  targetValue?: number,
  dailyProgress?: Record<string, number>,
  dailyTargets?: Record<string, number>
): number => {
  const isCompleted = completedSet.has(dateStr);
  const effectiveTarget = getEffectiveTargetForDate(dateStr, targetValue, dailyTargets);
  if (effectiveTarget && effectiveTarget > 0) {
    const logged = dailyProgress?.[dateStr] ?? (isCompleted ? effectiveTarget : 0);
    return Math.min(1.0, Math.max(0, logged / effectiveTarget));
  }
  return isCompleted ? 1.0 : 0;
};

const isDateValidForStreak = (
  dateStr: string,
  completedSet: Set<string>,
  targetValue?: number,
  dailyProgress?: Record<string, number>,
  dailyTargets?: Record<string, number>
): boolean => {
  if (completedSet.has(dateStr)) return true;
  const effectiveTarget = getEffectiveTargetForDate(dateStr, targetValue, dailyTargets);
  if (effectiveTarget && effectiveTarget > 0) {
    const logged = dailyProgress?.[dateStr] ?? 0;
    return logged / effectiveTarget >= 0.5;
  }
  return false;
};

/**
 * Calculate total completion score incorporating partial progress ratios
 * e.g., 100% = 1, 50% = 0.5, 20% = 0.2
 */
export const calculateTotalCompletions = (
  completedDates: string[],
  targetValue?: number,
  dailyProgress?: Record<string, number>,
  notScheduledDates?: string[],
  dailyTargets?: Record<string, number>
): number => {
  const hasAnyTarget =
    Boolean(targetValue && targetValue > 0) ||
    Boolean(dailyTargets && Object.keys(dailyTargets).length > 0);
  if (!hasAnyTarget) {
    const validCompleted = notScheduledDates
      ? completedDates.filter((d) => !notScheduledDates.includes(d))
      : completedDates;
    return Number(validCompleted.length.toFixed(2));
  }

  const notScheduledSet = new Set(notScheduledDates || []);
  const completedSet = new Set(completedDates);
  const allDates = new Set([...completedDates, ...Object.keys(dailyProgress || {})]);
  let totalScore = 0;

  allDates.forEach((dateStr) => {
    if (notScheduledSet.has(dateStr)) return;
    totalScore += getProgressRatioForDate(
      dateStr,
      completedSet,
      targetValue,
      dailyProgress,
      dailyTargets
    );
  });

  return Number(totalScore.toFixed(2));
};

/**
 * Calculate current streak for a habit (consecutive completed scheduled days or >= 50% progress).
 * If today is scheduled and not completed yet, today is skipped so an active streak from yesterday
 * is preserved until the day ends.
 */
export const calculateStreak = (
  completedDates: string[],
  scheduledDays?: number[],
  targetValue?: number,
  dailyProgress?: Record<string, number>,
  notScheduledDates?: string[],
  dailyTargets?: Record<string, number>
): number => {
  const schedule = scheduledDays || [...ALL_WEEKDAYS];
  const notScheduledSet = new Set(notScheduledDates || []);
  const completedSet = new Set(completedDates);

  let streak = 0;
  const currentDate = new Date();
  currentDate.setHours(0, 0, 0, 0);

  for (let i = 0; i < 365; i++) {
    const dayOfWeek = currentDate.getDay();
    const dateStr = formatToDateString(currentDate);
    const isNotScheduled = notScheduledSet.has(dateStr) || !schedule.includes(dayOfWeek);

    if (!isNotScheduled) {
      const isStreakValid = isDateValidForStreak(
        dateStr,
        completedSet,
        targetValue,
        dailyProgress,
        dailyTargets
      );

      if (isStreakValid) {
        streak++;
      } else if (i === 0) {
        // Today is still in progress — keep counting backwards from yesterday
      } else {
        break;
      }
    }

    currentDate.setDate(currentDate.getDate() - 1);
  }

  return streak;
};

/**
 * Calculate the longest (best) streak across the habit's tracked history up to today.
 */
export const calculateBestStreak = (
  completedDates: string[],
  scheduledDays?: number[],
  startDateInput?: Date,
  targetValue?: number,
  dailyProgress?: Record<string, number>,
  notScheduledDates?: string[],
  dailyTargets?: Record<string, number>
): number => {
  const schedule = scheduledDays || [...ALL_WEEKDAYS];
  const notScheduledSet = new Set(notScheduledDates || []);
  const completedSet = new Set(completedDates);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const startDate = startDateInput ? new Date(startDateInput) : new Date(today);
  startDate.setHours(0, 0, 0, 0);

  if (startDate > today) return 0;

  let best = 0;
  let running = 0;

  const currentDate = new Date(startDate);
  while (currentDate <= today) {
    const dayOfWeek = currentDate.getDay();
    const dateStr = formatToDateString(currentDate);
    const isNotScheduled = notScheduledSet.has(dateStr) || !schedule.includes(dayOfWeek);

    if (!isNotScheduled) {
      const isValid = isDateValidForStreak(
        dateStr,
        completedSet,
        targetValue,
        dailyProgress,
        dailyTargets
      );
      if (isValid) {
        running++;
        if (running > best) best = running;
      } else if (currentDate.getTime() < today.getTime()) {
        running = 0;
      }
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return best;
};

/**
 * Calculate overall consistency percentage:
 * (sum of progress ratios on scheduled days / total scheduled days that have passed) * 100
 */
export const calculateConsistency = (
  completedDates: string[],
  scheduledDays?: number[],
  startDateInput?: Date,
  targetValue?: number,
  dailyProgress?: Record<string, number>,
  notScheduledDates?: string[],
  dailyTargets?: Record<string, number>
): number => {
  const schedule = scheduledDays || [...ALL_WEEKDAYS];
  const notScheduledSet = new Set(notScheduledDates || []);
  const completedSet = new Set(completedDates);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const startDate = startDateInput ? new Date(startDateInput) : new Date(today);
  startDate.setHours(0, 0, 0, 0);

  let scheduledDayCount = 0;
  let totalProgressScore = 0;

  const currentDate = new Date(startDate);
  while (currentDate <= today) {
    const dayOfWeek = currentDate.getDay();
    const dateStr = formatToDateString(currentDate);
    const isNotScheduled = notScheduledSet.has(dateStr) || !schedule.includes(dayOfWeek);

    if (!isNotScheduled) {
      scheduledDayCount++;
      totalProgressScore += getProgressRatioForDate(
        dateStr,
        completedSet,
        targetValue,
        dailyProgress,
        dailyTargets
      );
    }
    currentDate.setDate(currentDate.getDate() + 1);
  }

  if (scheduledDayCount === 0) return 0;
  return Math.min(100, Math.round((totalProgressScore / scheduledDayCount) * 100));
};

/**
 * Compute all core analytics metrics for a single habit in one reusable call.
 */
export const computeHabitMetrics = (habit: DailyHabit): HabitComputedMetrics => {
  const scheduledDays = habit.scheduledDays || [...ALL_WEEKDAYS];
  const completedDates = habit.completedDates || [];
  const notScheduledDates = habit.notScheduledDates || [];
  const startDateObj = getEffectiveHabitStartDate(habit);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = formatToDateString(today);
  const startMidnight = new Date(startDateObj);
  startMidnight.setHours(0, 0, 0, 0);

  const totalDaysTracked = Math.max(
    1,
    Math.floor((today.getTime() - startMidnight.getTime()) / (1000 * 60 * 60 * 24)) + 1
  );

  const completedSet = new Set(completedDates);
  const isDueToday =
    startMidnight <= today &&
    !notScheduledDates.includes(todayStr) &&
    scheduledDays.includes(today.getDay());
  const todayRatio = getProgressRatioForDate(
    todayStr,
    completedSet,
    habit.targetValue,
    habit.dailyProgress,
    habit.dailyTargets
  );
  const isCompletedToday = completedSet.has(todayStr) || todayRatio >= 1;

  const streak = calculateStreak(
    completedDates,
    scheduledDays,
    habit.targetValue,
    habit.dailyProgress,
    notScheduledDates,
    habit.dailyTargets
  );
  const bestStreak = Math.max(
    streak,
    calculateBestStreak(
      completedDates,
      scheduledDays,
      startDateObj,
      habit.targetValue,
      habit.dailyProgress,
      notScheduledDates,
      habit.dailyTargets
    )
  );
  const totalCompletions = calculateTotalCompletions(
    completedDates,
    habit.targetValue,
    habit.dailyProgress,
    notScheduledDates,
    habit.dailyTargets
  );
  const consistency = calculateConsistency(
    completedDates,
    scheduledDays,
    startDateObj,
    habit.targetValue,
    habit.dailyProgress,
    notScheduledDates,
    habit.dailyTargets
  );

  return {
    streak,
    bestStreak,
    totalCompletions,
    consistency,
    isDueToday,
    isCompletedToday,
    todayRatio,
    totalDaysTracked,
    startDateObj,
  };
};

/**
 * Aggregate daily completion momentum across a list of habits for the last N days (default 14).
 */
export const calculateDailyHabitTrend = (
  habits: DailyHabit[],
  daysCount = 14
): DailyTrendPoint[] => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const prepared = habits.map((habit) => {
    const startDate = getEffectiveHabitStartDate(habit);
    startDate.setHours(0, 0, 0, 0);
    return {
      startTime: startDate.getTime(),
      scheduledSet: new Set(habit.scheduledDays || [...ALL_WEEKDAYS]),
      completedSet: new Set(habit.completedDates || []),
      notScheduledSet: new Set(habit.notScheduledDates || []),
      targetValue: habit.targetValue,
      dailyProgress: habit.dailyProgress,
      dailyTargets: habit.dailyTargets,
    };
  });

  const points: DailyTrendPoint[] = [];

  for (let offset = daysCount - 1; offset >= 0; offset--) {
    const date = new Date(today);
    date.setDate(today.getDate() - offset);
    const dateTime = date.getTime();
    const dateStr = formatToDateString(date);
    const dayOfWeek = date.getDay();

    let scheduledCount = 0;
    let completedScore = 0;

    for (const h of prepared) {
      if (dateTime < h.startTime) continue;
      if (h.notScheduledSet.has(dateStr) || !h.scheduledSet.has(dayOfWeek)) continue;

      scheduledCount++;
      completedScore += getProgressRatioForDate(
        dateStr,
        h.completedSet,
        h.targetValue,
        h.dailyProgress,
        h.dailyTargets
      );
    }

    const rate = scheduledCount > 0 ? Math.min(100, Math.round((completedScore / scheduledCount) * 100)) : -1;

    points.push({
      dateStr,
      dayLabel: WEEKDAY_SHORT_LABELS[dayOfWeek],
      shortDate: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      dayNumber: date.getDate(),
      dayOfWeek,
      isToday: offset === 0,
      completedScore: Number(completedScore.toFixed(1)),
      scheduledCount,
      rate,
    });
  }

  return points;
};

/**
 * Aggregate habit completion rate by day of week (Sun..Sat) over the recent tracking window.
 */
export const calculateWeekdayPerformance = (
  habits: DailyHabit[],
  lookbackDays = 90
): WeekdayPerformancePoint[] => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const buckets = WEEKDAY_SHORT_LABELS.map((label, dayIndex) => ({
    dayIndex,
    label,
    completedScore: 0,
    scheduledCount: 0,
  }));

  const earliestAllowed = new Date(today);
  earliestAllowed.setDate(today.getDate() - (lookbackDays - 1));

  for (const habit of habits) {
    const startRaw = getEffectiveHabitStartDate(habit);
    startRaw.setHours(0, 0, 0, 0);
    const iterStart = startRaw > earliestAllowed ? startRaw : earliestAllowed;
    if (iterStart > today) continue;

    const scheduledSet = new Set(habit.scheduledDays || [...ALL_WEEKDAYS]);
    const completedSet = new Set(habit.completedDates || []);
    const notScheduledSet = new Set(habit.notScheduledDates || []);

    const cursor = new Date(iterStart);
    while (cursor <= today) {
      const dayOfWeek = cursor.getDay();
      const dateStr = formatToDateString(cursor);

      if (!notScheduledSet.has(dateStr) && scheduledSet.has(dayOfWeek)) {
        buckets[dayOfWeek].scheduledCount++;
        buckets[dayOfWeek].completedScore += getProgressRatioForDate(
          dateStr,
          completedSet,
          habit.targetValue,
          habit.dailyProgress,
          habit.dailyTargets
        );
      }

      cursor.setDate(cursor.getDate() + 1);
    }
  }

  return buckets.map((b) => ({
    dayIndex: b.dayIndex,
    label: b.label,
    completedScore: Number(b.completedScore.toFixed(1)),
    scheduledCount: b.scheduledCount,
    rate: b.scheduledCount > 0 ? Math.min(100, Math.round((b.completedScore / b.scheduledCount) * 100)) : -1,
  }));
};

/**
 * Get the past 7 days completion status
 */
export const getPast7DaysStatus = (
  completedDates: string[]
): { date: string; completed: boolean }[] => {
  const completedSet = new Set(completedDates);
  const past7Days: { date: string; completed: boolean }[] = [];

  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dateStr = formatToDateString(date);
    past7Days.push({
      date: dateStr,
      completed: completedSet.has(dateStr),
    });
  }

  return past7Days;
};

/**
 * Get the day abbreviation from date string (YYYY-MM-DD format)
 */
export const getDayAbbreviation = (dateStr: string): string => {
  const [year, month, day] = dateStr.split('-');
  const date = new Date(`${year}-${month}-${day}T00:00:00`);
  return WEEKDAY_SHORT_LABELS[date.getDay()];
};
