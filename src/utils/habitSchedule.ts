import { CustomSchedule, DailyHabit, RoutineHabitConfig, TimeSlot, getHabitSetIds } from '@/types';
import { ALL_WEEKDAYS } from '@/constants/defaults';
import { WEEKDAY_SHORT_LABELS } from '@/constants/calendar';

export const sanitizeRoutineConfig = (config: RoutineHabitConfig): RoutineHabitConfig => {
  const clean: RoutineHabitConfig = {
    scheduledDays: Array.isArray(config.scheduledDays) ? [...config.scheduledDays] : [...ALL_WEEKDAYS],
    startTime: config.startTime || '09:00',
    endTime: config.endTime || '10:00',
  };

  if (config.customSchedule && Object.keys(config.customSchedule).length > 0) {
    const cleanCustom: CustomSchedule = {};
    Object.entries(config.customSchedule).forEach(([dayKey, slots]) => {
      if (Array.isArray(slots) && slots.length > 0) {
        cleanCustom[Number(dayKey)] = slots.map((s) => ({
          startTime: s.startTime || clean.startTime,
          endTime: s.endTime || clean.endTime,
        }));
      }
    });
    if (Object.keys(cleanCustom).length > 0) {
      clean.customSchedule = cleanCustom;
    }
  }

  if (typeof config.targetValue === 'number' && config.targetValue > 0) {
    clean.targetValue = config.targetValue;
    if (typeof config.targetUnit === 'string' && config.targetUnit.trim()) {
      clean.targetUnit = config.targetUnit.trim();
    }
  }

  return clean;
};

export const extractHabitBaseConfig = (
  habit: Pick<
    DailyHabit,
    'scheduledDays' | 'startTime' | 'endTime' | 'customSchedule' | 'targetValue' | 'targetUnit'
  >
): RoutineHabitConfig =>
  sanitizeRoutineConfig({
    scheduledDays: habit.scheduledDays || [...ALL_WEEKDAYS],
    startTime: habit.startTime || '09:00',
    endTime: habit.endTime || '10:00',
    customSchedule: habit.customSchedule,
    targetValue: habit.targetValue,
    targetUnit: habit.targetUnit,
  });

export const getHabitConfigForRoutine = (
  habit: DailyHabit,
  setId?: string | null
): RoutineHabitConfig => {
  if (setId && habit.routineConfigs?.[setId]) {
    return sanitizeRoutineConfig(habit.routineConfigs[setId]);
  }
  return extractHabitBaseConfig(habit);
};

export const resolveHabitForRoutine = (
  habit: DailyHabit,
  setId?: string | null
): DailyHabit => {
  if (!setId || !habit.routineConfigs?.[setId]) return habit;
  const cfg = habit.routineConfigs[setId];
  return {
    ...habit,
    scheduledDays: Array.isArray(cfg.scheduledDays) ? cfg.scheduledDays : habit.scheduledDays,
    startTime: cfg.startTime || habit.startTime,
    endTime: cfg.endTime || habit.endTime,
    customSchedule:
      cfg.customSchedule && Object.keys(cfg.customSchedule).length > 0
        ? cfg.customSchedule
        : undefined,
    targetValue: typeof cfg.targetValue === 'number' && cfg.targetValue > 0 ? cfg.targetValue : undefined,
    targetUnit:
      typeof cfg.targetValue === 'number' && cfg.targetValue > 0 && cfg.targetUnit
        ? cfg.targetUnit
        : undefined,
  };
};

export const buildUpdatedRoutineConfigs = (
  habit: DailyHabit,
  activeSetId: string | undefined,
  nextSetIds: string[],
  editedConfig: RoutineHabitConfig
): Record<string, RoutineHabitConfig> => {
  const cleanEdited = sanitizeRoutineConfig(editedConfig);
  const existingBase = extractHabitBaseConfig(habit);
  const previousConfigs = habit.routineConfigs || {};
  const previousSetIds = getHabitSetIds(habit);
  const nextConfigs: Record<string, RoutineHabitConfig> = {};

  for (const sId of nextSetIds) {
    if (activeSetId && sId === activeSetId) {
      nextConfigs[sId] = cleanEdited;
    } else if (previousConfigs[sId]) {
      nextConfigs[sId] = sanitizeRoutineConfig(previousConfigs[sId]);
    } else if (previousSetIds.includes(sId)) {
      // Preserve legacy top-level config for other existing routines before overwriting top-level
      nextConfigs[sId] = existingBase;
    } else {
      // Newly linked routine inherits the edited schedule as its starting point
      nextConfigs[sId] = cleanEdited;
    }
  }

  return nextConfigs;
};

export const timeToMinutes = (timeString: string): number => {
  const [hours, minutes] = timeString.split(':').map(Number);
  return hours * 60 + minutes;
};

export const getHabitTimeSlotsForDay = (
  habit: DailyHabit,
  dayOfWeek: number
): TimeSlot[] => {
  if (habit.customSchedule?.[dayOfWeek] && habit.customSchedule[dayOfWeek].length > 0) {
    return habit.customSchedule[dayOfWeek];
  }
  if (habit.scheduledDays.includes(dayOfWeek)) {
    return [{ startTime: habit.startTime || '09:00', endTime: habit.endTime || '10:00' }];
  }
  return [];
};

export const sortHabitsByTodaySchedule = (
  habits: DailyHabit[],
  dayOfWeek: number = new Date().getDay()
): DailyHabit[] => {
  return [...habits].sort((a, b) => {
    const aSlots = getHabitTimeSlotsForDay(a, dayOfWeek);
    const bSlots = getHabitTimeSlotsForDay(b, dayOfWeek);

    const aStart =
      aSlots.length > 0
        ? Math.min(...aSlots.map((s) => timeToMinutes(s.startTime)))
        : timeToMinutes(a.startTime || '09:00');
    const bStart =
      bSlots.length > 0
        ? Math.min(...bSlots.map((s) => timeToMinutes(s.startTime)))
        : timeToMinutes(b.startTime || '09:00');

    if (aStart !== bStart) {
      return aStart - bStart;
    }

    const aEnd =
      aSlots.length > 0
        ? Math.min(...aSlots.map((s) => timeToMinutes(s.endTime)))
        : timeToMinutes(a.endTime || '10:00');
    const bEnd =
      bSlots.length > 0
        ? Math.min(...bSlots.map((s) => timeToMinutes(s.endTime)))
        : timeToMinutes(b.endTime || '10:00');

    if (aEnd !== bEnd) {
      return aEnd - bEnd;
    }

    return a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' });
  });
};

export const formatScheduledDays = (days?: number[]): string => {
  if (!days || days.length === 0 || days.length === 7) return 'Every day';
  return [...days]
    .sort((a, b) => a - b)
    .map((d) => WEEKDAY_SHORT_LABELS[d])
    .join(', ');
};
