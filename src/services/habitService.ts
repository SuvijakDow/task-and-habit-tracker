import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '@/config/firebase';
import {
  DailyHabit,
  RoutineHabitConfig,
  getHabitSetIds,
  getTaskLinkChips,
  mergeTaskLinkChips,
  normalizeTaskLinkChips,
} from '@/types';
import { ALL_WEEKDAYS } from '@/constants/defaults';
import { formatToDateString, parseToDate, toLocalDate } from '@/utils/dateUtils';
import {
  extractHabitBaseConfig,
  getHabitConfigForRoutine,
  sanitizeRoutineConfig,
} from '@/utils/habitSchedule';

// Re-export split modules so consumers can import from focused modules or habitService seamlessly
export {
  getUserHabitSets,
  createHabitSet,
  setActiveHabitSet,
  updateHabitSet,
  deleteHabitSet,
} from '@/services/habitSetService';
export {
  calculateTotalCompletions,
  calculateStreak,
  calculateBestStreak,
  calculateConsistency,
  getPast7DaysStatus,
  getDayAbbreviation,
} from '@/utils/habitStats';
export {
  getHabitTimeSlotsForDay,
  sortHabitsByTodaySchedule,
  timeToMinutes,
  formatScheduledDays,
} from '@/utils/habitSchedule';
export { PASTEL_HABIT_COLORS } from '@/constants/colors';
export { getHabitColorHex, hexToRgba } from '@/utils/colorUtils';

const DAILY_HABITS_COLLECTION = 'dailyHabits';

export type HabitDateStatus = 'completed' | 'not_scheduled' | 'missed' | 'partial';

const mapDocToHabit = (docId: string, data: Record<string, any>): DailyHabit => {
  const normalizedLinkChips = normalizeTaskLinkChips(data.linkChips, data.linkChip);
  return {
    id: docId,
    ...data,
    scheduledDays: data.scheduledDays || [...ALL_WEEKDAYS],
    startTime: data.startTime || '09:00',
    endTime: data.endTime || '10:00',
    customSchedule: data.customSchedule || undefined,
    color: data.color || undefined,
    setId: data.setId || undefined,
    setIds: Array.isArray(data.setIds) ? data.setIds : data.setId ? [data.setId] : [],
    routineConfigs:
      data.routineConfigs && typeof data.routineConfigs === 'object'
        ? data.routineConfigs
        : undefined,
    targetValue: data.targetValue || undefined,
    targetUnit: data.targetUnit || undefined,
    dailyProgress: data.dailyProgress || undefined,
    dailyTargets:
      data.dailyTargets && typeof data.dailyTargets === 'object' ? data.dailyTargets : undefined,
    notScheduledDates: data.notScheduledDates || [],
    linkChip: normalizedLinkChips[0],
    linkChips: normalizedLinkChips.length > 0 ? normalizedLinkChips : undefined,
    trackingStartDate: data.trackingStartDate ? data.trackingStartDate.toDate() : undefined,
    createdAt: data.createdAt?.toDate?.() || new Date(),
    updatedAt: data.updatedAt?.toDate?.() || new Date(),
  } as DailyHabit;
};

export const createDailyHabit = async (
  userId: string,
  habitData: Omit<DailyHabit, 'id' | 'createdAt' | 'updatedAt' | 'userId'>
): Promise<string> => {
  try {
    const payload: Record<string, any> = {
      userId,
      title: habitData.title,
      completedDates: habitData.completedDates || [],
      scheduledDays: habitData.scheduledDays || [...ALL_WEEKDAYS],
      startTime: habitData.startTime || '09:00',
      endTime: habitData.endTime || '10:00',
      dailyProgress: habitData.dailyProgress || {},
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };

    if (habitData.color) payload.color = habitData.color;
    if (habitData.setId) payload.setId = habitData.setId;
    if (Array.isArray(habitData.setIds)) {
      payload.setIds = habitData.setIds;
    } else if (habitData.setId) {
      payload.setIds = [habitData.setId];
    }
    if (habitData.routineConfigs && Object.keys(habitData.routineConfigs).length > 0) {
      const cleanConfigs: Record<string, RoutineHabitConfig> = {};
      Object.entries(habitData.routineConfigs).forEach(([setIdKey, cfg]) => {
        if (cfg) cleanConfigs[setIdKey] = sanitizeRoutineConfig(cfg);
      });
      if (Object.keys(cleanConfigs).length > 0) {
        payload.routineConfigs = cleanConfigs;
      }
    }
    if (habitData.dailyTargets && Object.keys(habitData.dailyTargets).length > 0) {
      payload.dailyTargets = habitData.dailyTargets;
    }
    if (habitData.targetValue !== undefined && habitData.targetValue !== null && habitData.targetValue > 0) {
      payload.targetValue = habitData.targetValue;
    }
    if (habitData.targetUnit !== undefined && habitData.targetUnit !== null && habitData.targetUnit.trim().length > 0) {
      payload.targetUnit = habitData.targetUnit.trim();
    }
    if (habitData.customSchedule) payload.customSchedule = habitData.customSchedule;
    if (habitData.trackingStartDate) {
      payload.trackingStartDate = Timestamp.fromDate(habitData.trackingStartDate);
    }
    if (Array.isArray(habitData.notScheduledDates)) {
      payload.notScheduledDates = habitData.notScheduledDates;
    }
    if (typeof habitData.order === 'number') {
      payload.order = habitData.order;
    }
    const cleanLinkChips = normalizeTaskLinkChips(habitData.linkChips, habitData.linkChip);
    if (cleanLinkChips.length > 0) {
      payload.linkChips = cleanLinkChips;
      payload.linkChip = cleanLinkChips[0];
    }

    const docRef = await addDoc(collection(db, DAILY_HABITS_COLLECTION), payload);
    return docRef.id;
  } catch (error) {
    console.error('Error creating daily habit:', error);
    throw error;
  }
};

export const getUserDailyHabits = async (userId: string): Promise<DailyHabit[]> => {
  try {
    const q = query(collection(db, DAILY_HABITS_COLLECTION), where('userId', '==', userId));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map((d) => mapDocToHabit(d.id, d.data()));
  } catch (error) {
    console.error('Error getting user daily habits:', error);
    throw error;
  }
};

export const updateHabitProgress = async (
  habitId: string,
  dateString: string,
  progressValue: number,
  targetValue?: number
): Promise<void> => {
  try {
    const docRef = doc(db, DAILY_HABITS_COLLECTION, habitId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) return;

    const data = docSnap.data();
    const newProgressValue = Math.max(0, progressValue);
    const updatedProgress = { ...(data.dailyProgress || {}), [dateString]: newProgressValue };

    const completedDates: string[] = data.completedDates || [];
    const isAlreadyCompleted = completedDates.includes(dateString);
    const target = targetValue || data.targetValue;
    const updatedTargets: Record<string, number> = { ...(data.dailyTargets || {}) };
    if (target && target > 0) {
      updatedTargets[dateString] = target;
    }

    let nextCompletedDates = [...completedDates];
    if (target && target > 0) {
      if (newProgressValue >= target && !isAlreadyCompleted) {
        nextCompletedDates.push(dateString);
      } else if (newProgressValue < target && isAlreadyCompleted) {
        nextCompletedDates = nextCompletedDates.filter((d) => d !== dateString);
      }
    }

    const updatePayload: Record<string, any> = {
      dailyProgress: updatedProgress,
      completedDates: nextCompletedDates,
      updatedAt: Timestamp.now(),
    };
    if (Object.keys(updatedTargets).length > 0) {
      updatePayload.dailyTargets = updatedTargets;
    }

    await updateDoc(docRef, updatePayload);
  } catch (error) {
    console.error('Error updating habit progress:', error);
    throw error;
  }
};

export const updateDailyHabit = async (
  habitId: string,
  updates: Record<string, any>
): Promise<void> => {
  try {
    const docRef = doc(db, DAILY_HABITS_COLLECTION, habitId);
    const cleanUpdates: Record<string, any> = { updatedAt: Timestamp.now() };
    Object.entries(updates).forEach(([key, value]) => {
      if (value !== undefined) {
        cleanUpdates[key] = value;
      }
    });
    if ('linkChips' in updates || 'linkChip' in updates) {
      const cleanLinkChips = normalizeTaskLinkChips(updates.linkChips, updates.linkChip);
      cleanUpdates.linkChips = cleanLinkChips;
      cleanUpdates.linkChip = cleanLinkChips[0] || null;
    }
    await updateDoc(docRef, cleanUpdates);
  } catch (error) {
    console.error('Error updating daily habit:', error);
    throw error;
  }
};

export const resetHabitData = async (habitId: string): Promise<void> => {
  try {
    await updateDoc(doc(db, DAILY_HABITS_COLLECTION, habitId), {
      completedDates: [],
      notScheduledDates: [],
      dailyProgress: {},
      dailyTargets: {},
      trackingStartDate: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
  } catch (error) {
    console.error('Error resetting habit data:', error);
    throw error;
  }
};

export const updateHabitDateStatus = async (
  habitId: string,
  dateString: string,
  newStatus: HabitDateStatus,
  progressValue?: number,
  effectiveTargetValue?: number
): Promise<void> => {
  try {
    const docRef = doc(db, DAILY_HABITS_COLLECTION, habitId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) return;

    const data = docSnap.data();
    let completedDates: string[] = Array.isArray(data.completedDates) ? [...data.completedDates] : [];
    let notScheduledDates: string[] = Array.isArray(data.notScheduledDates)
      ? [...data.notScheduledDates]
      : [];
    const dailyProgress: Record<string, number> = { ...(data.dailyProgress || {}) };
    const dailyTargets: Record<string, number> = { ...(data.dailyTargets || {}) };
    const targetValue: number | undefined =
      effectiveTargetValue && effectiveTargetValue > 0
        ? effectiveTargetValue
        : data.dailyTargets?.[dateString] || data.targetValue;

    if (newStatus === 'completed') {
      if (!completedDates.includes(dateString)) {
        completedDates.push(dateString);
      }
      notScheduledDates = notScheduledDates.filter((d) => d !== dateString);
      if (targetValue && targetValue > 0) {
        dailyProgress[dateString] = progressValue !== undefined ? progressValue : targetValue;
        dailyTargets[dateString] = targetValue;
      }
    } else if (newStatus === 'not_scheduled') {
      completedDates = completedDates.filter((d) => d !== dateString);
      if (!notScheduledDates.includes(dateString)) {
        notScheduledDates.push(dateString);
      }
      delete dailyProgress[dateString];
      delete dailyTargets[dateString];
    } else if (newStatus === 'missed') {
      completedDates = completedDates.filter((d) => d !== dateString);
      notScheduledDates = notScheduledDates.filter((d) => d !== dateString);
      delete dailyProgress[dateString];
      delete dailyTargets[dateString];
    } else if (newStatus === 'partial') {
      completedDates = completedDates.filter((d) => d !== dateString);
      notScheduledDates = notScheduledDates.filter((d) => d !== dateString);
      const val = progressValue ?? 1;
      dailyProgress[dateString] = val;
      if (targetValue && targetValue > 0) {
        dailyTargets[dateString] = targetValue;
        if (val >= targetValue) {
          completedDates.push(dateString);
        }
      }
    }

    await updateDoc(docRef, {
      completedDates,
      notScheduledDates,
      dailyProgress,
      dailyTargets,
      updatedAt: Timestamp.now(),
    });
  } catch (error) {
    console.error('Error updating habit date status:', error);
    throw error;
  }
};

export const markHabitCompletedToday = async (habitId: string): Promise<void> => {
  try {
    const today = formatToDateString(new Date());
    await updateDoc(doc(db, DAILY_HABITS_COLLECTION, habitId), {
      completedDates: arrayUnion(today),
      notScheduledDates: arrayRemove(today),
      updatedAt: Timestamp.now(),
    });
  } catch (error) {
    console.error('Error marking habit as completed today:', error);
    throw error;
  }
};

export const unmarkHabitCompletedDate = async (
  habitId: string,
  dateString: string
): Promise<void> => {
  try {
    await updateDoc(doc(db, DAILY_HABITS_COLLECTION, habitId), {
      completedDates: arrayRemove(dateString),
      updatedAt: Timestamp.now(),
    });
  } catch (error) {
    console.error('Error unmarking habit completion date:', error);
    throw error;
  }
};

export const deleteDailyHabit = async (habitId: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, DAILY_HABITS_COLLECTION, habitId));
  } catch (error) {
    console.error('Error deleting daily habit:', error);
    throw error;
  }
};

/**
 * Link an existing habit into a routine with its own independent schedule/target config,
 * while safely snapshotting legacy configs of any other routines the habit already belongs to.
 */
export const addHabitToRoutine = async (
  habit: DailyHabit,
  targetSetId: string,
  config: RoutineHabitConfig
): Promise<DailyHabit> => {
  const existingSetIds = getHabitSetIds(habit);
  const nextSetIds = Array.from(new Set([...existingSetIds, targetSetId]));
  const baseConfig = extractHabitBaseConfig(habit);
  const nextRoutineConfigs: Record<string, RoutineHabitConfig> = {};

  for (const sId of existingSetIds) {
    nextRoutineConfigs[sId] = habit.routineConfigs?.[sId]
      ? sanitizeRoutineConfig(habit.routineConfigs[sId])
      : baseConfig;
  }
  nextRoutineConfigs[targetSetId] = sanitizeRoutineConfig(config);

  await updateDailyHabit(habit.id, {
    setIds: nextSetIds,
    setId: nextSetIds[0] || targetSetId,
    routineConfigs: nextRoutineConfigs,
  });

  return {
    ...habit,
    setIds: nextSetIds,
    setId: nextSetIds[0] || targetSetId,
    routineConfigs: nextRoutineConfigs,
    updatedAt: new Date(),
  };
};

/**
 * Remove a habit from a single routine without erasing its lifetime history or other routines.
 */
export const removeHabitFromRoutine = async (
  habit: DailyHabit,
  targetSetId: string
): Promise<DailyHabit> => {
  const remainingSetIds = getHabitSetIds(habit).filter((id) => id !== targetSetId);
  const nextRoutineConfigs: Record<string, RoutineHabitConfig> = {};
  if (habit.routineConfigs) {
    Object.entries(habit.routineConfigs).forEach(([sId, cfg]) => {
      if (sId !== targetSetId && remainingSetIds.includes(sId)) {
        nextRoutineConfigs[sId] = sanitizeRoutineConfig(cfg);
      }
    });
  }

  await updateDailyHabit(habit.id, {
    setIds: remainingSetIds,
    setId: remainingSetIds[0] || null,
    routineConfigs: nextRoutineConfigs,
  });

  return {
    ...habit,
    setIds: remainingSetIds,
    setId: remainingSetIds[0],
    routineConfigs: Object.keys(nextRoutineConfigs).length > 0 ? nextRoutineConfigs : undefined,
    updatedAt: new Date(),
  };
};

/**
 * Link all habits from sourceSetId into targetSetId, cloning each habit's schedule/target
 * into routineConfigs[targetSetId] so habits stay shared with zero duplicates.
 */
export const copyHabitsToRoutine = async (
  sourceSetId: string,
  targetSetId: string,
  allHabits: DailyHabit[]
): Promise<DailyHabit[]> => {
  const sourceHabits = allHabits.filter((h) => getHabitSetIds(h).includes(sourceSetId));
  if (sourceHabits.length === 0) return [];

  return Promise.all(
    sourceHabits.map((habit) => {
      const sourceConfig = getHabitConfigForRoutine(habit, sourceSetId);
      return addHabitToRoutine(habit, targetSetId, sourceConfig);
    })
  );
};

/**
 * Merge duplicate habits (e.g. same name across multiple routines) into one unified habit:
 * combines completedDates, dailyProgress, dailyTargets, notScheduledDates, and preserves
 * each routine's independent schedule/target inside routineConfigs.
 */
export const mergeDuplicateHabits = async (
  primaryHabit: DailyHabit,
  duplicateHabits: DailyHabit[]
): Promise<DailyHabit> => {
  if (duplicateHabits.length === 0) return primaryHabit;

  const allInGroup = [...duplicateHabits, primaryHabit]; // primary last so primary wins on conflicts

  const completedSet = new Set<string>();
  const notScheduledSet = new Set<string>();
  const mergedDailyProgress: Record<string, number> = {};
  const mergedDailyTargets: Record<string, number> = {};
  const mergedSetIdsSet = new Set<string>();
  const mergedRoutineConfigs: Record<string, RoutineHabitConfig> = {};

  let earliestStartMs = Infinity;
  let mergedLinkChips = getTaskLinkChips(primaryHabit);

  for (const h of allInGroup) {
    (h.completedDates || []).forEach((d) => completedSet.add(d));
    (h.notScheduledDates || []).forEach((d) => notScheduledSet.add(d));

    const startCandidate = toLocalDate(h.trackingStartDate || h.createdAt);
    if (startCandidate && startCandidate.getTime() < earliestStartMs) {
      earliestStartMs = startCandidate.getTime();
    }

    const hChips = getTaskLinkChips(h);
    if (hChips.length > 0) {
      mergedLinkChips = mergeTaskLinkChips(mergedLinkChips, hChips);
    }

    if (h.dailyTargets) {
      Object.entries(h.dailyTargets).forEach(([dateStr, tVal]) => {
        if (typeof tVal === 'number' && tVal > 0) {
          mergedDailyTargets[dateStr] = tVal;
        }
      });
    }

    if (h.dailyProgress) {
      Object.entries(h.dailyProgress).forEach(([dateStr, pVal]) => {
        const numericVal = Number(pVal) || 0;
        const prevVal = mergedDailyProgress[dateStr] || 0;
        if (numericVal >= prevVal) {
          mergedDailyProgress[dateStr] = numericVal;
          if (!mergedDailyTargets[dateStr] && h.targetValue && h.targetValue > 0) {
            mergedDailyTargets[dateStr] = h.targetValue;
          }
        }
      });
    }

    const hSetIds = getHabitSetIds(h);
    const hBaseCfg = extractHabitBaseConfig(h);
    for (const sId of hSetIds) {
      mergedSetIdsSet.add(sId);
      mergedRoutineConfigs[sId] = h.routineConfigs?.[sId]
        ? sanitizeRoutineConfig(h.routineConfigs[sId])
        : hBaseCfg;
    }
  }

  const mergedCompletedDates = Array.from(completedSet).sort();
  if (mergedCompletedDates.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(mergedCompletedDates[0])) {
    const earliestCompleted = parseToDate(mergedCompletedDates[0]);
    if (!isNaN(earliestCompleted.getTime()) && earliestCompleted.getTime() < earliestStartMs) {
      earliestStartMs = earliestCompleted.getTime();
    }
  }
  const mergedNotScheduledDates = Array.from(notScheduledSet)
    .filter((d) => !completedSet.has(d))
    .sort();
  const mergedSetIds = Array.from(mergedSetIdsSet);
  const earliestStartDate =
    Number.isFinite(earliestStartMs) ? new Date(earliestStartMs) : primaryHabit.trackingStartDate;

  const updatePayload: Record<string, any> = {
    completedDates: mergedCompletedDates,
    notScheduledDates: mergedNotScheduledDates,
    dailyProgress: mergedDailyProgress,
    dailyTargets: mergedDailyTargets,
    setIds: mergedSetIds,
    setId: mergedSetIds[0] || primaryHabit.setId || null,
    routineConfigs: mergedRoutineConfigs,
    ...(mergedLinkChips.length > 0
      ? { linkChips: mergedLinkChips, linkChip: mergedLinkChips[0] }
      : {}),
    ...(earliestStartDate ? { trackingStartDate: Timestamp.fromDate(earliestStartDate) } : {}),
  };

  await updateDailyHabit(primaryHabit.id, updatePayload);
  await Promise.all(duplicateHabits.map((dup) => deleteDailyHabit(dup.id)));

  return {
    ...primaryHabit,
    completedDates: mergedCompletedDates,
    notScheduledDates: mergedNotScheduledDates,
    dailyProgress: mergedDailyProgress,
    dailyTargets: Object.keys(mergedDailyTargets).length > 0 ? mergedDailyTargets : undefined,
    setIds: mergedSetIds,
    setId: mergedSetIds[0] || primaryHabit.setId,
    routineConfigs: Object.keys(mergedRoutineConfigs).length > 0 ? mergedRoutineConfigs : undefined,
    linkChip: mergedLinkChips[0],
    linkChips: mergedLinkChips.length > 0 ? mergedLinkChips : undefined,
    trackingStartDate: earliestStartDate,
    updatedAt: new Date(),
  };
};
