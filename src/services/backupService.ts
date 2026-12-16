import {
  Category,
  DailyHabit,
  HabitSet,
  RoutineHabitConfig,
  Task,
  TaskPreset,
  UserProfile,
  getHabitSetIds,
  getTaskLinkChips,
  mergeTaskLinkChips,
  normalizeTaskLinkChips,
  sortByCreationAndOrder,
} from '@/types';
import { extractHabitBaseConfig, sanitizeRoutineConfig } from '@/utils/habitSchedule';
import { Timestamp } from 'firebase/firestore';
import { createTask, getUserTasks, updateTask } from '@/services/taskService';
import { createDailyHabit, getUserDailyHabits, updateDailyHabit } from '@/services/habitService';
import { createHabitSet, getUserHabitSets } from '@/services/habitSetService';
import { createCategory, getUserCategories } from '@/services/categoryService';
import { createTaskPreset, getUserTaskPresets } from '@/services/taskPresetService';
import { clearAllUserData } from '@/services/accountService';
import {
  FontWeightMode,
  LetterSpacingMode,
  getStoredFontId,
  getStoredFontWeightMode,
  getStoredLetterSpacingMode,
} from '@/utils/fontUtils';
import {
  GradientMode,
  composeThemeMode,
  getStoredGradientMode,
  normalizeThemeMode,
  parseThemeMode,
} from '@/utils/gradientUtils';
import { SoundTheme, getStoredSoundTheme, getStoredSoundVolume } from '@/utils/audio';
import { AppLanguage, getStoredLanguage, isValidLanguage } from '@/i18n';
import { toLocalDate } from '@/utils/dateUtils';

export type BackupImportMode = 'replace' | 'merge';

export interface ImportBackupResult {
  tasksAddedCount: number;
  tasksUpdatedCount: number;
  habitsAddedCount: number;
  habitsMergedCount: number;
  importedDisplayName?: string;
  importedPhotoURL?: string;
  importedLanguage?: AppLanguage;
  importedFont?: string;
  importedFontWeightMode?: FontWeightMode;
  importedLetterSpacingMode?: LetterSpacingMode;
  importedGradient?: GradientMode;
  importedSoundTheme?: SoundTheme;
  importedSoundVolume?: number;
}

export const exportUserBackupFile = async (
  user: { uid: string; email?: string | null; displayName?: string | null; photoURL?: string | null },
  userProfile?: UserProfile | null
): Promise<void> => {
  const [userTasks, userHabits, userCategories, userSets, userTaskPresets] = await Promise.all([
    getUserTasks(user.uid),
    getUserDailyHabits(user.uid),
    getUserCategories(user.uid),
    getUserHabitSets(user.uid),
    getUserTaskPresets(user.uid),
  ]);

  const displayName = userProfile?.displayName || user.displayName || '';
  const photoURL = userProfile?.photoURL || user.photoURL || '';
  const language = userProfile?.language || getStoredLanguage();
  const selectedFont = userProfile?.selectedFont || getStoredFontId();
  const fontWeightMode = userProfile?.fontWeightMode || getStoredFontWeightMode();
  const letterSpacingMode = userProfile?.letterSpacingMode || getStoredLetterSpacingMode();
  const gradientMode = normalizeThemeMode(userProfile?.gradientMode || getStoredGradientMode());
  const { colorScheme, gradientEnabled } = parseThemeMode(gradientMode);
  const soundTheme = userProfile?.soundTheme || getStoredSoundTheme();
  const soundVolume =
    typeof userProfile?.soundVolume === 'number'
      ? userProfile.soundVolume
      : getStoredSoundVolume();

  const backupObj = {
    exportDate: new Date().toISOString(),
    appName: 'Task & Habit Tracker',
    version: '2.5',
    user: {
      uid: user.uid,
      email: user.email,
      displayName,
      photoURL,
      language,
      selectedFont,
      fontWeightMode,
      letterSpacingMode,
      gradientMode,
      colorScheme,
      gradientEnabled,
      soundTheme,
      soundVolume,
    },
    data: {
      tasks: userTasks,
      habits: userHabits,
      categories: userCategories,
      habitSets: userSets,
      taskPresets: userTaskPresets,
      settings: {
        displayName,
        photoURL,
        language,
        selectedFont,
        fontWeightMode,
        letterSpacingMode,
        gradientMode,
        colorScheme,
        gradientEnabled,
        soundTheme,
        soundVolume,
      },
    },
  };

  const blob = new Blob([JSON.stringify(backupObj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `tracker-backup-${new Date().toISOString().split('T')[0]}.json`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const importUserBackupFile = async (
  userId: string,
  file: File,
  importMode: BackupImportMode
): Promise<ImportBackupResult> => {
  const text = await file.text();
  let backupObj: any;
  try {
    backupObj = JSON.parse(text);
  } catch {
    throw new Error('Could not parse JSON backup file');
  }

  if (!backupObj?.data || !backupObj?.appName) {
    throw new Error('Invalid backup file format');
  }

  if (backupObj.appName !== 'Task & Habit Tracker') {
    throw new Error('This backup file is not compatible with this app');
  }

  if (importMode === 'replace') {
    await clearAllUserData(userId);
  }

  const { tasks, habits, categories, habitSets, taskPresets } = backupObj.data;

  let existingCategories: Category[] = [];
  let existingHabitSets: HabitSet[] = [];
  let existingTaskPresets: TaskPreset[] = [];
  let existingTasks: Task[] = [];
  let existingHabits: DailyHabit[] = [];

  if (importMode === 'merge') {
    [existingCategories, existingHabitSets, existingTaskPresets, existingTasks, existingHabits] =
      await Promise.all([
        getUserCategories(userId),
        getUserHabitSets(userId),
        getUserTaskPresets(userId),
        getUserTasks(userId),
        getUserDailyHabits(userId),
      ]);
  }

  const categoryMapping = new Map<string, string>();
  const categoryNameMapping = new Map<string, string>();
  const habitSetMapping = new Map<string, string>();
  const taskPresetMapping = new Map<string, string>();

  // 1. Categories
  if (Array.isArray(categories) && categories.length > 0) {
    const orderedBackupCategories = sortByCreationAndOrder(categories);
    let nextMergeCategoryOrder =
      existingCategories.reduce(
        (max, c, i) => Math.max(max, typeof c.order === 'number' ? c.order : i),
        -1
      ) + 1;

    for (let idx = 0; idx < orderedBackupCategories.length; idx++) {
      const category: any = orderedBackupCategories[idx];
      try {
        const normalizedCatName = (category.name || '').trim().toLowerCase();
        if (importMode === 'merge') {
          const matchedCategory = existingCategories.find(
            (c) => c.name.trim().toLowerCase() === normalizedCatName
          );
          if (matchedCategory) {
            if (category.id) categoryMapping.set(category.id, matchedCategory.id);
            if (normalizedCatName) categoryNameMapping.set(normalizedCatName, matchedCategory.id);
            continue;
          }
        }

        const newCategory = await createCategory(userId, {
          name: category.name,
          color: category.color,
          order: importMode === 'replace' ? idx : nextMergeCategoryOrder++,
        });
        if (category.id) categoryMapping.set(category.id, newCategory.id);
        if (normalizedCatName) categoryNameMapping.set(normalizedCatName, newCategory.id);
        if (importMode === 'merge') existingCategories.push(newCategory);
      } catch (err) {
        console.warn('Failed to import category:', category.name, err);
      }
    }
  }

  // 2. Habit sets (Routines)
  let firstImportedHabitSetId: string | undefined;
  if (Array.isArray(habitSets) && habitSets.length > 0) {
    const orderedBackupSets = sortByCreationAndOrder(habitSets);
    const anyBackupSetActive = orderedBackupSets.some((s: any) => Boolean(s?.isActive));
    let assignedActiveSet = false;
    let nextMergeSetOrder = existingHabitSets.reduce(
      (max, s, i) => Math.max(max, typeof s.order === 'number' ? s.order : i),
      -1
    ) + 1;

    for (let idx = 0; idx < orderedBackupSets.length; idx++) {
      const set: any = orderedBackupSets[idx];
      try {
        if (importMode === 'merge') {
          const matchedSet = existingHabitSets.find(
            (s) => s.name.trim().toLowerCase() === (set.name || '').trim().toLowerCase()
          );
          if (matchedSet) {
            habitSetMapping.set(set.id, matchedSet.id);
            if (!firstImportedHabitSetId) firstImportedHabitSetId = matchedSet.id;
            continue;
          }
        }

        let shouldBeActive = false;
        if (importMode === 'replace') {
          if (!assignedActiveSet && (anyBackupSetActive ? Boolean(set.isActive) : idx === 0)) {
            shouldBeActive = true;
            assignedActiveSet = true;
          }
        } else {
          shouldBeActive = existingHabitSets.length === 0;
        }

        const newSet = await createHabitSet(userId, {
          name: set.name,
          color: set.color,
          isActive: shouldBeActive,
          order: importMode === 'replace' ? idx : nextMergeSetOrder++,
        });
        habitSetMapping.set(set.id, newSet.id);
        if (!firstImportedHabitSetId) firstImportedHabitSetId = newSet.id;
        if (importMode === 'merge') existingHabitSets.push(newSet);
      } catch (err) {
        console.warn('Failed to import habit set:', set.name, err);
      }
    }
  }

  // 3. Task presets (Periods)
  if (Array.isArray(taskPresets) && taskPresets.length > 0) {
    const orderedBackupPresets = sortByCreationAndOrder(taskPresets);
    const anyBackupPresetActive = orderedBackupPresets.some((p: any) => Boolean(p?.isActive));
    let assignedActivePreset = false;
    let nextMergePresetOrder = existingTaskPresets.reduce(
      (max, p, i) => Math.max(max, typeof p.order === 'number' ? p.order : i),
      -1
    ) + 1;

    for (let idx = 0; idx < orderedBackupPresets.length; idx++) {
      const preset: any = orderedBackupPresets[idx];
      try {
        if (importMode === 'merge') {
          const matchedPreset = existingTaskPresets.find(
            (p) => p.name.trim().toLowerCase() === (preset.name || '').trim().toLowerCase()
          );
          if (matchedPreset) {
            taskPresetMapping.set(preset.id, matchedPreset.id);
            continue;
          }
        }

        let shouldBeActive = false;
        if (importMode === 'replace') {
          if (!assignedActivePreset && (anyBackupPresetActive ? Boolean(preset.isActive) : idx === 0)) {
            shouldBeActive = true;
            assignedActivePreset = true;
          }
        } else {
          shouldBeActive = existingTaskPresets.length === 0;
        }

        const nextPresetOrder = importMode === 'replace' ? idx : nextMergePresetOrder++;
        const newPreset = await createTaskPreset(
          userId,
          preset.name,
          preset.color,
          shouldBeActive,
          nextPresetOrder
        );
        taskPresetMapping.set(preset.id, newPreset.id);
        if (importMode === 'merge') existingTaskPresets.push(newPreset);
      } catch (err) {
        console.warn('Failed to import task preset:', preset.name, err);
      }
    }
  }

  let tasksAddedCount = 0;
  let tasksUpdatedCount = 0;

  // 4. Tasks
  if (Array.isArray(tasks) && tasks.length > 0) {
    for (const task of tasks) {
      try {
        const mappedCategoryId =
          categoryMapping.get(task.category) ||
          (typeof task.category === 'string'
            ? categoryNameMapping.get(task.category.trim().toLowerCase())
            : undefined) ||
          task.category;
        const mappedPresetId = taskPresetMapping.get(task.setId) || task.setId;
        const normalizedTitle = (task.title || '').trim().toLowerCase();
        const parsedDueDate = toLocalDate(task.dueDate);
        const cleanLinkChips = normalizeTaskLinkChips(task.linkChips, task.linkChip);

        if (importMode === 'merge') {
          const existingTask = existingTasks.find(
            (t) =>
              t.title.trim().toLowerCase() === normalizedTitle &&
              (t.setId || '') === (mappedPresetId || '')
          );

          if (existingTask) {
            const updatesToApply: Record<string, any> = {};

            if (task.isCompleted && !existingTask.isCompleted) updatesToApply.isCompleted = true;
            if (task.isStarred && !existingTask.isStarred) updatesToApply.isStarred = true;
            if (task.description && !existingTask.description) {
              updatesToApply.description = task.description;
            }
            if (parsedDueDate && !existingTask.dueDate) {
              updatesToApply.dueDate = parsedDueDate;
            }
            if (cleanLinkChips.length > 0) {
              const existingChips = getTaskLinkChips(existingTask);
              const mergedChips = mergeTaskLinkChips(existingChips, cleanLinkChips);
              if (mergedChips.length > existingChips.length) {
                updatesToApply.linkChips = mergedChips;
                updatesToApply.linkChip = mergedChips[0];
              }
            }

            if (Array.isArray(task.subtasks) && task.subtasks.length > 0) {
              const currentSubtasks = (existingTask.subtasks || []).map((st) => ({ ...st }));
              let subtaskModified = false;
              for (const st of task.subtasks) {
                if (!st || !st.title) continue;
                const stMatch = currentSubtasks.find(
                  (cst) => cst.title.trim().toLowerCase() === st.title.trim().toLowerCase()
                );
                if (stMatch) {
                  if (st.isCompleted && !stMatch.isCompleted) {
                    stMatch.isCompleted = true;
                    subtaskModified = true;
                  }
                  if (st.dueDate && !stMatch.dueDate) {
                    stMatch.dueDate = st.dueDate;
                    subtaskModified = true;
                  }
                } else {
                  currentSubtasks.push({
                    id:
                      st.id ||
                      'subtask_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
                    title: st.title,
                    isCompleted: Boolean(st.isCompleted),
                    ...(st.dueDate ? { dueDate: st.dueDate } : {}),
                  });
                  subtaskModified = true;
                }
              }
              if (subtaskModified) {
                updatesToApply.subtasks = currentSubtasks;
                updatesToApply.isCompleted =
                  currentSubtasks.length > 0 && currentSubtasks.every((s) => s.isCompleted);
              }
            }

            if (Object.keys(updatesToApply).length > 0) {
              await updateTask(existingTask.id, updatesToApply);
              Object.assign(existingTask, updatesToApply);
              tasksUpdatedCount++;
            }
            continue;
          }
        }

        const taskDataToCreate: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'userId'> = {
          title: task.title || '',
          description: task.description || '',
          category: mappedCategoryId,
          dueDate: parsedDueDate,
          isCompleted: Boolean(task.isCompleted),
          isStarred: Boolean(task.isStarred),
          subtasks: Array.isArray(task.subtasks) ? task.subtasks : [],
          setId: mappedPresetId || undefined,
          ...(cleanLinkChips.length > 0
            ? { linkChips: cleanLinkChips, linkChip: cleanLinkChips[0] }
            : {}),
        };

        const createdTaskId = await createTask(userId, taskDataToCreate);
        tasksAddedCount++;
        if (importMode === 'merge') {
          existingTasks.push({
            ...taskDataToCreate,
            id: createdTaskId,
            userId,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
      } catch (err) {
        console.warn('Failed to import task:', task.title, err);
      }
    }
  }

  let habitsAddedCount = 0;
  let habitsMergedCount = 0;

  // 5. Habits
  if (Array.isArray(habits) && habits.length > 0) {
    for (const habit of habits) {
      try {
        const rawSetIds: string[] = Array.isArray(habit.setIds)
          ? habit.setIds.filter((id: unknown): id is string => typeof id === 'string' && Boolean(id))
          : habit.setId && typeof habit.setId === 'string'
          ? [habit.setId]
          : [];

        const mappedSetIds = Array.from(
          new Set(
            habitSetMapping.size > 0
              ? rawSetIds
                  .map((id) => habitSetMapping.get(id))
                  .filter((id): id is string => Boolean(id))
              : rawSetIds
          )
        );
        if (mappedSetIds.length === 0 && firstImportedHabitSetId) {
          mappedSetIds.push(firstImportedHabitSetId);
        }
        const mappedSetId = mappedSetIds[0];

        const mappedRoutineConfigs: Record<string, RoutineHabitConfig> = {};
        if (habit.routineConfigs && typeof habit.routineConfigs === 'object') {
          Object.entries(habit.routineConfigs).forEach(([oldSetId, rawCfg]) => {
            if (!rawCfg || typeof rawCfg !== 'object') return;
            const newSetId =
              habitSetMapping.size > 0 ? habitSetMapping.get(oldSetId) : oldSetId;
            if (!newSetId) return;
            mappedRoutineConfigs[newSetId] = sanitizeRoutineConfig(rawCfg as RoutineHabitConfig);
          });
        }

        const cleanDailyTargets: Record<string, number> = {};
        if (habit.dailyTargets && typeof habit.dailyTargets === 'object') {
          Object.entries(habit.dailyTargets).forEach(([dateKey, val]) => {
            const num = Number(val);
            if (Number.isFinite(num) && num > 0) {
              cleanDailyTargets[dateKey] = num;
            }
          });
        }

        const normalizedHabitTitle = (habit.title || '').trim().toLowerCase();
        const cleanHabitLinkChips = normalizeTaskLinkChips(habit.linkChips, habit.linkChip);
        const parsedTrackingStartDate =
          toLocalDate(habit.trackingStartDate || habit.createdAt) || undefined;
        const importedBaseConfig = extractHabitBaseConfig({
          scheduledDays: Array.isArray(habit.scheduledDays)
            ? habit.scheduledDays
            : [0, 1, 2, 3, 4, 5, 6],
          startTime: habit.startTime || '09:00',
          endTime: habit.endTime || '10:00',
          customSchedule: habit.customSchedule,
          targetValue: habit.targetValue,
          targetUnit: habit.targetUnit,
        });

        if (importMode === 'merge') {
          const existingHabit = existingHabits.find(
            (h) => h.title.trim().toLowerCase() === normalizedHabitTitle
          );

          if (existingHabit) {
            const mergedCompletedDates = Array.from(
              new Set([...(existingHabit.completedDates || []), ...(habit.completedDates || [])])
            );
            const completedSet = new Set(mergedCompletedDates);

            const mergedDailyProgress: Record<string, number> = {
              ...(existingHabit.dailyProgress || {}),
            };
            if (habit.dailyProgress && typeof habit.dailyProgress === 'object') {
              Object.entries(habit.dailyProgress).forEach(([date, val]) => {
                const existingVal = mergedDailyProgress[date] || 0;
                mergedDailyProgress[date] = Math.max(existingVal, Number(val) || 0);
              });
            }

            const mergedDailyTargets: Record<string, number> = {
              ...cleanDailyTargets,
              ...(existingHabit.dailyTargets || {}),
            };

            // A date cannot simultaneously be completed and not_scheduled
            const mergedNotScheduledDates = Array.from(
              new Set([
                ...(existingHabit.notScheduledDates || []),
                ...(habit.notScheduledDates || []),
              ])
            ).filter((d) => !completedSet.has(d));

            const existingSetIds = getHabitSetIds(existingHabit);
            const mergedSetIds = Array.from(new Set([...existingSetIds, ...mappedSetIds]));

            const existingBaseConfig = extractHabitBaseConfig(existingHabit);
            const mergedRoutineConfigs: Record<string, RoutineHabitConfig> = {};
            // Preserve imported routine configs (falling back to imported base config)
            for (const sId of mappedSetIds) {
              mergedRoutineConfigs[sId] = mappedRoutineConfigs[sId] || importedBaseConfig;
            }
            Object.entries(mappedRoutineConfigs).forEach(([sId, cfg]) => {
              mergedRoutineConfigs[sId] = cfg;
            });
            // Preserve existing routine configs (existing wins on same setId)
            for (const sId of existingSetIds) {
              mergedRoutineConfigs[sId] =
                existingHabit.routineConfigs?.[sId] || existingBaseConfig;
            }
            if (existingHabit.routineConfigs) {
              Object.entries(existingHabit.routineConfigs).forEach(([sId, cfg]) => {
                mergedRoutineConfigs[sId] = sanitizeRoutineConfig(cfg);
              });
            }

            const existingStart = toLocalDate(
              existingHabit.trackingStartDate || existingHabit.createdAt
            );
            const earliestStart =
              parsedTrackingStartDate &&
              (!existingStart || parsedTrackingStartDate.getTime() < existingStart.getTime())
                ? parsedTrackingStartDate
                : undefined;

            const habitUpdates: Record<string, any> = {
              completedDates: mergedCompletedDates,
              dailyProgress: mergedDailyProgress,
              notScheduledDates: mergedNotScheduledDates,
              setIds: mergedSetIds,
              setId: mergedSetIds[0] || existingHabit.setId,
              ...(Object.keys(mergedDailyTargets).length > 0
                ? { dailyTargets: mergedDailyTargets }
                : {}),
              ...(Object.keys(mergedRoutineConfigs).length > 0
                ? { routineConfigs: mergedRoutineConfigs }
                : {}),
              ...(earliestStart ? { trackingStartDate: Timestamp.fromDate(earliestStart) } : {}),
            };

            if (cleanHabitLinkChips.length > 0) {
              const existingChips = getTaskLinkChips(existingHabit);
              const mergedChips = mergeTaskLinkChips(existingChips, cleanHabitLinkChips);
              if (mergedChips.length > existingChips.length) {
                habitUpdates.linkChips = mergedChips;
                habitUpdates.linkChip = mergedChips[0];
              }
            }
            if (
              (!existingHabit.targetValue || existingHabit.targetValue <= 0) &&
              typeof habit.targetValue === 'number' &&
              habit.targetValue > 0
            ) {
              habitUpdates.targetValue = habit.targetValue;
              if (typeof habit.targetUnit === 'string' && habit.targetUnit.trim()) {
                habitUpdates.targetUnit = habit.targetUnit.trim();
              }
            }
            if (
              (!existingHabit.customSchedule ||
                Object.keys(existingHabit.customSchedule).length === 0) &&
              habit.customSchedule &&
              Object.keys(habit.customSchedule).length > 0
            ) {
              habitUpdates.customSchedule = habit.customSchedule;
            }

            await updateDailyHabit(existingHabit.id, habitUpdates);
            Object.assign(existingHabit, habitUpdates);

            habitsMergedCount++;
            continue;
          }
        }

        const habitDataToCreate: Omit<DailyHabit, 'id' | 'createdAt' | 'updatedAt' | 'userId'> = {
          title: habit.title || '',
          completedDates: Array.isArray(habit.completedDates) ? habit.completedDates : [],
          scheduledDays: Array.isArray(habit.scheduledDays) ? habit.scheduledDays : [0, 1, 2, 3, 4, 5, 6],
          startTime: habit.startTime || '09:00',
          endTime: habit.endTime || '10:00',
          customSchedule: habit.customSchedule,
          color: habit.color,
          setId: mappedSetId,
          setIds: mappedSetIds,
          ...(Object.keys(mappedRoutineConfigs).length > 0
            ? { routineConfigs: mappedRoutineConfigs }
            : {}),
          order: typeof habit.order === 'number' ? habit.order : undefined,
          targetValue: habit.targetValue,
          targetUnit: habit.targetUnit,
          dailyProgress: habit.dailyProgress,
          ...(Object.keys(cleanDailyTargets).length > 0 ? { dailyTargets: cleanDailyTargets } : {}),
          notScheduledDates: Array.isArray(habit.notScheduledDates) ? habit.notScheduledDates : [],
          ...(cleanHabitLinkChips.length > 0
            ? { linkChips: cleanHabitLinkChips, linkChip: cleanHabitLinkChips[0] }
            : {}),
          trackingStartDate: parsedTrackingStartDate,
        };

        const createdHabitId = await createDailyHabit(userId, habitDataToCreate);
        habitsAddedCount++;
        if (importMode === 'merge') {
          existingHabits.push({
            ...habitDataToCreate,
            id: createdHabitId,
            userId,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
      } catch (err) {
        console.warn('Failed to import habit:', habit.title, err);
      }
    }
  }

  const rawDisplayName = backupObj.data?.settings?.displayName ?? backupObj.user?.displayName;
  const importedDisplayName =
    typeof rawDisplayName === 'string' && rawDisplayName.trim() ? rawDisplayName.trim() : undefined;
  const rawPhotoURL = backupObj.data?.settings?.photoURL ?? backupObj.user?.photoURL;
  const importedPhotoURL =
    typeof rawPhotoURL === 'string' && rawPhotoURL.trim() ? rawPhotoURL.trim() : undefined;
  const rawImportedLang = backupObj.data?.settings?.language || backupObj.user?.language;
  const importedLanguage = isValidLanguage(rawImportedLang) ? rawImportedLang : undefined;
  const importedFont = backupObj.data?.settings?.selectedFont || backupObj.user?.selectedFont;
  const importedFontWeightMode =
    backupObj.data?.settings?.fontWeightMode || backupObj.user?.fontWeightMode;
  const importedLetterSpacingMode =
    backupObj.data?.settings?.letterSpacingMode || backupObj.user?.letterSpacingMode;
  const rawImportedGradient =
    backupObj.data?.settings?.gradientMode || backupObj.user?.gradientMode;
  const rawImportedScheme =
    backupObj.data?.settings?.colorScheme ?? backupObj.user?.colorScheme;
  const rawImportedGradientEnabled =
    backupObj.data?.settings?.gradientEnabled ?? backupObj.user?.gradientEnabled;

  let importedGradient: GradientMode | undefined;
  if (typeof rawImportedGradient === 'string' && rawImportedGradient.trim()) {
    importedGradient = normalizeThemeMode(rawImportedGradient);
  } else if (
    (rawImportedScheme === 'light' || rawImportedScheme === 'dark') &&
    typeof rawImportedGradientEnabled === 'boolean'
  ) {
    importedGradient = composeThemeMode(rawImportedScheme, rawImportedGradientEnabled);
  }
  const importedSoundTheme = backupObj.data?.settings?.soundTheme || backupObj.user?.soundTheme;
  const rawImportedVolume = backupObj.data?.settings?.soundVolume ?? backupObj.user?.soundVolume;
  const importedSoundVolume = typeof rawImportedVolume === 'number' ? rawImportedVolume : undefined;

  return {
    tasksAddedCount,
    tasksUpdatedCount,
    habitsAddedCount,
    habitsMergedCount,
    importedDisplayName,
    importedPhotoURL,
    importedLanguage,
    importedFont,
    importedFontWeightMode,
    importedLetterSpacingMode,
    importedGradient,
    importedSoundTheme,
    importedSoundVolume,
  };
};
