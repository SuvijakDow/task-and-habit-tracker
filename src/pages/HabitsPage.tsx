import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useDeferredValue } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Calendar,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  Flame,
  LayoutList,
  Library,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Table2,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import { DailyHabit, HabitSet, RoutineHabitConfig, getHabitSetIds, getTaskLinkChips, sortByCreationAndOrder } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useLanguage } from '@/context/LanguageContext';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import {
  addHabitToRoutine,
  copyHabitsToRoutine,
  createDailyHabit,
  getUserDailyHabits,
  markHabitCompletedToday,
  mergeDuplicateHabits,
  removeHabitFromRoutine,
  unmarkHabitCompletedDate,
  updateHabitProgress,
  updateDailyHabit,
  deleteDailyHabit,
} from '@/services/habitService';
import {
  getUserHabitSets,
  createHabitSet,
  reorderHabitSets,
  setActiveHabitSet,
  updateHabitSet,
  deleteHabitSet,
} from '@/services/habitSetService';
import { getTodayDateString } from '@/utils/dateUtils';
import { getHabitColorHex } from '@/utils/colorUtils';
import { FlipSnapshot, captureFlipSnapshot, playFlipSnapshot } from '@/utils/flipAnimation';
import { useModalTransition } from '@/hooks/useModalTransition';
import { useIsDesktop } from '@/hooks/useIsDesktop';
import {
  buildUpdatedRoutineConfigs,
  getHabitTimeSlotsForDay,
  resolveHabitForRoutine,
  sanitizeRoutineConfig,
  sortHabitsByTodaySchedule,
  timeToMinutes,
} from '@/utils/habitSchedule';
import { showToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  playActionSound,
  playCheckSound,
  playDeleteSound,
  playSuccessSound,
  playUncheckSound,
} from '@/utils/audio';
import { HabitTimeline } from '@/components/habits/HabitTimeline';
import { HabitCard } from '@/components/habits/HabitCard';
import {
  AddExistingHabitSelection,
  HabitFormModal,
  HabitFormSubmitData,
} from '@/components/habits/HabitFormModal';
import { RoutineSelectorDropdown } from '@/components/habits/RoutineSelectorDropdown';
import HabitsTable from '@/components/habits/HabitsTable';
import { WeeklyScheduleModal } from '@/components/modals/WeeklyScheduleModal';
import { ManageHabitSetsModal } from '@/components/modals/ManageHabitSetsModal';

type HabitsViewMode = 'list' | 'timeline' | 'table';
type HabitStatusFilter = 'all' | 'pending' | 'done';

const getCurrentTimeSnapshot = () => {
  const now = new Date();
  return {
    todayDate: getTodayDateString(),
    todayDayIndex: now.getDay(),
    nowMinutes: now.getHours() * 60 + now.getMinutes(),
  };
};

const isHabitCompletedOnDate = (habit: DailyHabit, dateStr: string): boolean => {
  if (habit.completedDates?.includes(dateStr)) return true;
  if (habit.targetValue && habit.targetValue > 0) {
    return (habit.dailyProgress?.[dateStr] || 0) >= habit.targetValue;
  }
  return false;
};

export function HabitsPage() {
  const { user, loading: authLoading } = useAuth();
  const { registerRefreshHabits, registerRefreshHabitSets, refreshAnalytics } = useDataRefresh();
  const { t, pick } = useLanguage();
  const isDesktop = useIsDesktop();
  const [habits, setHabits] = useState<DailyHabit[]>([]);
  const habitsRef = useRef(habits);
  habitsRef.current = habits;

  const [habitSets, setHabitSets] = useState<HabitSet[]>([]);
  const [activeSetId, setActiveSetId] = useState<string>('');
  const [isManageSetsModalOpen, setIsManageSetsModalOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<HabitsViewMode>('list');
  const [statusFilter, setStatusFilter] = useState<HabitStatusFilter>('all');
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [isOtherDaysExpanded, setIsOtherDaysExpanded] = useState(true);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModalInitialTab, setAddModalInitialTab] = useState<'new' | 'existing'>('new');
  const [editingHabit, setEditingHabit] = useState<DailyHabit | null>(null);
  const [isWeeklyModalOpen, setIsWeeklyModalOpen] = useState(false);
  const [deletingHabitId, setDeletingHabitId] = useState<string | null>(null);
  const [isDeleteActionBusy, setIsDeleteActionBusy] = useState(false);

  // FLIP list-glide refs for Today's Habits smooth reorder / filter-out transitions
  const todayHabitsListRef = useRef<HTMLDivElement>(null);
  const pendingHabitFlipRef = useRef<FlipSnapshot | null>(null);

  const captureTodayHabitsFlip = useCallback(() => {
    pendingHabitFlipRef.current = captureFlipSnapshot(
      todayHabitsListRef.current,
      '[data-habit-row-id]',
      'data-habit-row-id'
    );
  }, []);

  // Live clock snapshot (updates every 30s for NOW line & midnight rollover)
  const [timeSnap, setTimeSnap] = useState(getCurrentTimeSnapshot);
  const { todayDate, todayDayIndex, nowMinutes } = timeSnap;

  useEffect(() => {
    const syncClock = () =>
      setTimeSnap((prev) => {
        const next = getCurrentTimeSnapshot();
        if (
          prev.todayDate === next.todayDate &&
          prev.todayDayIndex === next.todayDayIndex &&
          prev.nowMinutes === next.nowMinutes
        ) {
          return prev;
        }
        return next;
      });
    const interval = window.setInterval(syncClock, 30_000);
    window.addEventListener('focus', syncClock);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncClock);
    };
  }, []);

  const loadHabits = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      setLoadError(null);
      const [userHabits, sets] = await Promise.all([
        getUserDailyHabits(user.uid),
        getUserHabitSets(user.uid),
      ]);
      setHabits(sortHabitsByTodaySchedule(userHabits, new Date().getDay()));
      setHabitSets(sets);

      const active = sets.find((s) => s.isActive) || sets[0];
      if (active) {
        setActiveSetId(active.id);
      }
    } catch (err) {
      setLoadError('Could not load habits. Refresh and try again.');
      console.error('Error loading habits:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setHabits([]);
      setHabitSets([]);
      setLoadError(null);
      setLoading(false);
      return;
    }
    loadHabits();
  }, [user, loadHabits]);

  useEffect(() => {
    registerRefreshHabits(() => {
      loadHabits();
    });
  }, [registerRefreshHabits, loadHabits]);

  useEffect(() => {
    registerRefreshHabitSets(() => {
      loadHabits();
    });
  }, [registerRefreshHabitSets, loadHabits]);

  const sortedHabitSets = useMemo(() => sortByCreationAndOrder(habitSets), [habitSets]);

  const activeSet = useMemo(() => {
    return habitSets.find((s) => s.id === activeSetId) || habitSets[0];
  }, [habitSets, activeSetId]);

  const activeSetIdRef = useRef(activeSet?.id || activeSetId);
  activeSetIdRef.current = activeSet?.id || activeSetId;

  const activeRoutineHabits = useMemo(() => {
    if (!activeSet) return habits;
    const defaultSetId = habitSets[0]?.id;
    return habits
      .filter((h) => {
        const setIds = getHabitSetIds(h);
        if (setIds.length > 0) {
          return setIds.includes(activeSet.id);
        }
        return activeSet.id === defaultSetId;
      })
      .map((h) => resolveHabitForRoutine(h, activeSet.id));
  }, [habits, activeSet, habitSets]);

  // All habits scheduled for today (unfiltered by search/status, used for Hero Banner stats)
  const allHabitsDueToday = useMemo(() => {
    return sortHabitsByTodaySchedule(
      activeRoutineHabits.filter(
        (h) => !h.notScheduledDates?.includes(todayDate) && h.scheduledDays.includes(todayDayIndex)
      ),
      todayDayIndex
    );
  }, [activeRoutineHabits, todayDate, todayDayIndex]);

  const scheduledTodayCount = allHabitsDueToday.length;

  const completedTodayCount = useMemo(() => {
    return allHabitsDueToday.filter((h) => isHabitCompletedOnDate(h, todayDate)).length;
  }, [allHabitsDueToday, todayDate]);

  const remainingTodayCount = Math.max(0, scheduledTodayCount - completedTodayCount);

  const todayPercent = useMemo(() => {
    if (allHabitsDueToday.length === 0) return 0;
    const totalProgressSum = allHabitsDueToday.reduce((acc, h) => {
      if (h.completedDates?.includes(todayDate)) return acc + 1.0;
      if (h.targetValue && h.targetValue > 0) {
        return acc + Math.min(1.0, (h.dailyProgress?.[todayDate] || 0) / h.targetValue);
      }
      return acc;
    }, 0);
    return Math.round((totalProgressSum / allHabitsDueToday.length) * 100);
  }, [allHabitsDueToday, todayDate]);

  const isAllDoneToday = scheduledTodayCount > 0 && completedTodayCount === scheduledTodayCount;

  // Filtered habits (search + status filter) shared cleanly across List & Table views
  const filteredRoutineHabits = useMemo(() => {
    const normalized = deferredSearchQuery.trim().toLowerCase();
    return activeRoutineHabits.filter((h) => {
      if (normalized.length > 0) {
        const matchesTitle = h.title.toLowerCase().includes(normalized);
        const matchesLinks = getTaskLinkChips(h).some(
          (chip) =>
            (chip.label || '').toLowerCase().includes(normalized) ||
            (chip.url || '').toLowerCase().includes(normalized)
        );
        if (!matchesTitle && !matchesLinks) return false;
      }

      if (statusFilter === 'all') return true;
      const done = isHabitCompletedOnDate(h, todayDate);
      return statusFilter === 'done' ? done : !done;
    });
  }, [activeRoutineHabits, deferredSearchQuery, statusFilter, todayDate]);

  const { habitsDueToday, habitsOtherDays } = useMemo(() => {
    const dueToday = sortHabitsByTodaySchedule(
      filteredRoutineHabits.filter(
        (h) => !h.notScheduledDates?.includes(todayDate) && h.scheduledDays.includes(todayDayIndex)
      ),
      todayDayIndex
    );
    const otherDays = sortHabitsByTodaySchedule(
      filteredRoutineHabits.filter(
        (h) => h.notScheduledDates?.includes(todayDate) || !h.scheduledDays.includes(todayDayIndex)
      ),
      todayDayIndex
    );
    return { habitsDueToday: dueToday, habitsOtherDays: otherDays };
  }, [filteredRoutineHabits, todayDate, todayDayIndex]);

  // Play smooth FLIP list glide when today's habits filter out, complete, or delete
  useLayoutEffect(() => {
    const snapshot = pendingHabitFlipRef.current;
    if (!snapshot) return;
    pendingHabitFlipRef.current = null;
    playFlipSnapshot(todayHabitsListRef.current, snapshot, {
      selector: '[data-habit-row-id]',
      idAttr: 'data-habit-row-id',
      duration: 300,
    });
  }, [habitsDueToday]);

  // Precompute active "Happening Now" habit IDs so HabitCard never re-renders on every clock tick
  const happeningNowIds = useMemo(() => {
    const set = new Set<string>();
    for (const h of allHabitsDueToday) {
      if (isHabitCompletedOnDate(h, todayDate)) continue;
      const slots = getHabitTimeSlotsForDay(h, todayDayIndex);
      const active = slots.some((slot) => {
        const start = timeToMinutes(slot.startTime);
        const end = timeToMinutes(slot.endTime);
        const effectiveEnd = end > start ? end : start + 30;
        return nowMinutes >= start && nowMinutes < effectiveEnd;
      });
      if (active) set.add(h.id);
    }
    return set;
  }, [allHabitsDueToday, todayDate, todayDayIndex, nowMinutes]);

  // Identify the very next upcoming uncompleted habit today for the "Up Next" badge
  const upNextHabitId = useMemo(() => {
    let bestId: string | null = null;
    let bestStart = Infinity;
    for (const h of allHabitsDueToday) {
      if (isHabitCompletedOnDate(h, todayDate)) continue;
      const slots = getHabitTimeSlotsForDay(h, todayDayIndex);
      for (const slot of slots) {
        const start = timeToMinutes(slot.startTime);
        if (start > nowMinutes && start < bestStart) {
          bestStart = start;
          bestId = h.id;
        }
      }
    }
    return bestId;
  }, [allHabitsDueToday, todayDate, todayDayIndex, nowMinutes]);

  const handleSelectActiveSet = async (setId: string) => {
    if (!user || setId === activeSetId) return;

    const previousSetId = activeSetId;
    setActiveSetId(setId);
    setHabitSets((prev) => prev.map((s) => ({ ...s, isActive: s.id === setId })));

    try {
      await setActiveHabitSet(user.uid, setId);
      showToast(pick('Activated routine', 'เปลี่ยน Routine เรียบร้อย'), 'success');
    } catch (err) {
      console.error('Error activating habit set:', err);
      setActiveSetId(previousSetId);
      setHabitSets((prev) => prev.map((s) => ({ ...s, isActive: s.id === previousSetId })));
      showToast(pick('Failed to change active routine', 'เปลี่ยน Routine ไม่สำเร็จ'), 'error');
    }
  };

  const handleCreateSet = async (name: string, color?: string, copyFromSetId?: string) => {
    if (!user) return;
    const ordered = sortByCreationAndOrder(habitSets);
    const maxOrder = ordered.reduce(
      (max, s, idx) => Math.max(max, typeof s.order === 'number' ? s.order : idx),
      -1
    );
    const newSet = await createHabitSet(user.uid, {
      name,
      color,
      isActive: false,
      order: maxOrder + 1,
    });
    setHabitSets((prev) => sortByCreationAndOrder([...prev, newSet]));
    refreshAnalytics();

    if (copyFromSetId) {
      const updatedHabits = await copyHabitsToRoutine(copyFromSetId, newSet.id, habitsRef.current);
      if (updatedHabits.length > 0) {
        const updatedMap = new Map(updatedHabits.map((h) => [h.id, h]));
        setHabits((prev) => prev.map((h) => updatedMap.get(h.id) || h));
        refreshAnalytics();
        showToast(
          pick(
            `Created "${name}" with ${updatedHabits.length} linked habit${updatedHabits.length > 1 ? 's' : ''}`,
            `สร้าง "${name}" พร้อมเชื่อม ${updatedHabits.length} กิจวัตรเรียบร้อย`
          ),
          'success'
        );
        return;
      }
    }
    showToast(pick('Created routine', 'สร้าง Routine เรียบร้อย'), 'success');
  };

  const handleUpdateSet = async (setId: string, updates: Partial<HabitSet>) => {
    if (!user) return;
    await updateHabitSet(setId, updates);
    setHabitSets((prev) => prev.map((s) => (s.id === setId ? { ...s, ...updates } : s)));
    refreshAnalytics();
    showToast(pick('Updated routine', 'อัปเดต Routine เรียบร้อย'), 'success');
  };

  const handleReorderSets = async (orderedIds: string[]) => {
    if (!user || orderedIds.length <= 1) return;
    const previousSets = habitSets;
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    setHabitSets((prev) =>
      sortByCreationAndOrder(
        prev.map((s) => (orderMap.has(s.id) ? { ...s, order: orderMap.get(s.id)! } : s))
      )
    );
    try {
      await reorderHabitSets(orderedIds);
      refreshAnalytics();
    } catch (err) {
      console.error('Error reordering habit sets:', err);
      setHabitSets(previousSets);
      showToast(pick('Could not save routine order.', 'บันทึกลำดับ Routine ไม่สำเร็จ'), 'error');
    }
  };

  const handleDeleteSet = async (setId: string) => {
    if (!user) return;
    await deleteHabitSet(setId, user.uid);
    const remainingSets = habitSets.filter((s) => s.id !== setId);
    setHabitSets(remainingSets);
    setHabits((prev) =>
      prev
        .map((h) => {
          const ids = getHabitSetIds(h).filter((id) => id !== setId);
          let nextConfigs = h.routineConfigs;
          if (h.routineConfigs && setId in h.routineConfigs) {
            nextConfigs = { ...h.routineConfigs };
            delete nextConfigs[setId];
          }
          return { ...h, setIds: ids, setId: ids[0], routineConfigs: nextConfigs };
        })
        .filter((h) => h.setIds && h.setIds.length > 0)
    );

    if (setId === activeSetId && remainingSets.length > 0) {
      await setActiveHabitSet(user.uid, remainingSets[0].id);
      setActiveSetId(remainingSets[0].id);
    }
    refreshAnalytics();
    showToast(pick('Deleted routine', 'ลบ Routine เรียบร้อย'), 'success');
  };

  const handleMergeDuplicateGroup = useCallback(
    async (primary: DailyHabit, duplicates: DailyHabit[]) => {
      if (!user || duplicates.length === 0) return;
      const merged = await mergeDuplicateHabits(primary, duplicates);
      const removedIds = new Set(duplicates.map((d) => d.id));
      setHabits((prev) =>
        sortHabitsByTodaySchedule(
          prev.filter((h) => !removedIds.has(h.id)).map((h) => (h.id === merged.id ? merged : h)),
          new Date().getDay()
        )
      );
      playSuccessSound();
      refreshAnalytics();
      showToast(
        pick(`Merged "${merged.title}" into 1 unified habit`, `รวม "${merged.title}" เป็นรายการเดียวเรียบร้อย`),
        'success'
      );
    },
    [user, refreshAnalytics]
  );

  const handleCreateHabitSubmit = useCallback(
    async (data: HabitFormSubmitData) => {
      if (!user) return;

      const baseCfg = sanitizeRoutineConfig({
        scheduledDays: data.scheduledDays,
        startTime: data.startTime,
        endTime: data.endTime,
        customSchedule: data.customSchedule || undefined,
        targetValue: data.targetValue,
        targetUnit: data.targetUnit,
      });
      const initialRoutineConfigs: Record<string, RoutineHabitConfig> = {};
      data.setIds.forEach((sId) => {
        initialRoutineConfigs[sId] = baseCfg;
      });

      const newHabitId = await createDailyHabit(user.uid, {
        title: data.title,
        completedDates: [],
        scheduledDays: data.scheduledDays,
        startTime: data.startTime,
        endTime: data.endTime,
        customSchedule: data.customSchedule || undefined,
        color: data.color,
        setIds: data.setIds,
        setId: data.setIds[0],
        routineConfigs: initialRoutineConfigs,
        targetValue: data.targetValue,
        targetUnit: data.targetUnit,
        linkChip: data.linkChip,
        linkChips: data.linkChips.length > 0 ? data.linkChips : undefined,
      });

      const created: DailyHabit = {
        id: newHabitId,
        userId: user.uid,
        title: data.title,
        completedDates: [],
        scheduledDays: data.scheduledDays,
        startTime: data.startTime,
        endTime: data.endTime,
        customSchedule: data.customSchedule || undefined,
        color: data.color,
        setIds: data.setIds,
        setId: data.setIds[0],
        routineConfigs: initialRoutineConfigs,
        targetValue: data.targetValue,
        targetUnit: data.targetUnit,
        linkChip: data.linkChip,
        linkChips: data.linkChips.length > 0 ? data.linkChips : undefined,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      setHabits((prev) => sortHabitsByTodaySchedule([...prev, created], new Date().getDay()));
      setIsAddModalOpen(false);
      playActionSound();
      refreshAnalytics();
    },
    [user, refreshAnalytics]
  );

  const handleAddExistingHabits = useCallback(
    async (selections: AddExistingHabitSelection[]) => {
      if (!user || !activeSetIdRef.current || selections.length === 0) return;
      const targetSetId = activeSetIdRef.current;

      const updatedList = await Promise.all(
        selections.map((sel) => addHabitToRoutine(sel.habit, targetSetId, sel.config))
      );
      const updatedMap = new Map(updatedList.map((h) => [h.id, h]));

      setHabits((prev) =>
        sortHabitsByTodaySchedule(
          prev.map((h) => updatedMap.get(h.id) || h),
          new Date().getDay()
        )
      );
      setIsAddModalOpen(false);
      playActionSound();
      refreshAnalytics();
      showToast(
        pick(
          `Added ${updatedList.length} existing habit${updatedList.length > 1 ? 's' : ''} to this routine`,
          `เพิ่ม ${updatedList.length} กิจวัตรจากคลังเข้าสู่ Routine นี้แล้ว`
        ),
        'success'
      );
    },
    [user, refreshAnalytics]
  );

  const handleSaveEditSubmit = useCallback(
    async (data: HabitFormSubmitData) => {
      if (!user || !editingHabit) return;

      const habitId = editingHabit.id;
      const currentSetId = activeSetIdRef.current;
      const editedConfig: RoutineHabitConfig = {
        scheduledDays: data.scheduledDays,
        startTime: data.startTime,
        endTime: data.endTime,
        customSchedule: data.customSchedule || undefined,
        targetValue: data.targetValue,
        targetUnit: data.targetUnit,
      };
      const nextRoutineConfigs = buildUpdatedRoutineConfigs(
        editingHabit,
        currentSetId,
        data.setIds,
        editedConfig
      );

      await updateDailyHabit(habitId, {
        title: data.title,
        scheduledDays: data.scheduledDays,
        startTime: data.startTime,
        endTime: data.endTime,
        customSchedule: data.customSchedule ?? null,
        color: data.color,
        setIds: data.setIds,
        setId: data.setIds[0],
        routineConfigs: nextRoutineConfigs,
        targetValue: data.targetValue ?? null,
        targetUnit: data.targetUnit ?? null,
        linkChip: data.linkChip || null,
        linkChips: data.linkChips,
      });

      setHabits((prev) =>
        sortHabitsByTodaySchedule(
          prev.map((h) =>
            h.id === habitId
              ? {
                  ...h,
                  title: data.title,
                  scheduledDays: data.scheduledDays,
                  startTime: data.startTime,
                  endTime: data.endTime,
                  customSchedule: data.customSchedule || undefined,
                  color: data.color,
                  setIds: data.setIds,
                  setId: data.setIds[0],
                  routineConfigs: nextRoutineConfigs,
                  targetValue: data.targetValue,
                  targetUnit: data.targetUnit,
                  linkChip: data.linkChip,
                  linkChips: data.linkChips.length > 0 ? data.linkChips : undefined,
                  updatedAt: new Date(),
                }
              : h
          ),
          new Date().getDay()
        )
      );
      setEditingHabit(null);
      playActionSound();
      refreshAnalytics();
    },
    [user, editingHabit, refreshAnalytics]
  );

  const handleProgressChange = useCallback(
    async (habitId: string, newProgressValue: number) => {
      if (!user) return;
      const rawHabit = habitsRef.current.find((h) => h.id === habitId);
      if (!rawHabit) return;
      const habit = resolveHabitForRoutine(rawHabit, activeSetIdRef.current);

      const target = habit.targetValue && habit.targetValue > 0 ? habit.targetValue : 1;
      const previousVal = habit.dailyProgress?.[todayDate] ?? 0;
      const val =
        habit.targetValue && habit.targetValue > 0
          ? Math.min(target, Math.max(0, newProgressValue))
          : Math.max(0, newProgressValue);
      const isCompletedNow = val >= target;
      const wasCompleted = habit.completedDates.includes(todayDate);

      if (isCompletedNow && !wasCompleted) {
        playSuccessSound();
      } else if (val > previousVal) {
        playCheckSound();
      } else if (val < previousVal) {
        playUncheckSound();
      }

      const updatedDailyProgress = { ...(rawHabit.dailyProgress || {}), [todayDate]: val };
      const updatedDailyTargets =
        habit.targetValue && habit.targetValue > 0
          ? { ...(rawHabit.dailyTargets || {}), [todayDate]: habit.targetValue }
          : rawHabit.dailyTargets;
      const updatedCompletedDates = isCompletedNow
        ? [...new Set([...rawHabit.completedDates, todayDate])]
        : rawHabit.completedDates.filter((d) => d !== todayDate);

      captureTodayHabitsFlip();
      setHabits((prev) =>
        prev.map((h) =>
          h.id === habitId
            ? {
                ...h,
                dailyProgress: updatedDailyProgress,
                dailyTargets: updatedDailyTargets,
                completedDates: updatedCompletedDates,
              }
            : h
        )
      );

      try {
        await updateHabitProgress(habitId, todayDate, val, habit.targetValue);
        refreshAnalytics();
      } catch (err) {
        console.error('Error updating habit progress:', err);
        showToast('Failed to update progress', 'error');
      }
    },
    [todayDate, user, refreshAnalytics]
  );

  const handleToggleHabit = useCallback(
    async (habitId: string, isCompletedToday: boolean) => {
      if (!user) return;
      const rawHabit = habitsRef.current.find((h) => h.id === habitId);
      if (!rawHabit) return;
      const habit = resolveHabitForRoutine(rawHabit, activeSetIdRef.current);

      if (habit.targetValue && habit.targetValue > 0) {
        await handleProgressChange(habitId, isCompletedToday ? 0 : habit.targetValue);
        return;
      }

      if (!isCompletedToday) {
        playSuccessSound();
      } else {
        playUncheckSound();
      }

      const previousDates = [...rawHabit.completedDates];
      const optimisticDates = isCompletedToday
        ? rawHabit.completedDates.filter((date) => date !== todayDate)
        : [...rawHabit.completedDates, todayDate];

      captureTodayHabitsFlip();
      setHabits((prev) =>
        prev.map((h) => (h.id === habitId ? { ...h, completedDates: optimisticDates } : h))
      );

      try {
        if (isCompletedToday) {
          await unmarkHabitCompletedDate(habitId, todayDate);
        } else {
          await markHabitCompletedToday(habitId);
        }
        refreshAnalytics();
      } catch (err) {
        setHabits((prev) =>
          prev.map((h) => (h.id === habitId ? { ...h, completedDates: previousDates } : h))
        );
        showToast('Failed to update habit completion', 'error');
        console.error('Error toggling habit:', err);
      }
    },
    [handleProgressChange, todayDate, user, refreshAnalytics]
  );

  const handleEditHabit = useCallback((habitToEdit: DailyHabit) => {
    const rawHabit = habitsRef.current.find((h) => h.id === habitToEdit.id) || habitToEdit;
    setEditingHabit(rawHabit);
  }, []);

  const deletingHabit = useMemo(
    () => (deletingHabitId ? habits.find((h) => h.id === deletingHabitId) || null : null),
    [deletingHabitId, habits]
  );
  const deletingHabitRoutineCount = deletingHabit ? getHabitSetIds(deletingHabit).length : 0;
  const isSharedDeleteOpen = Boolean(deletingHabit && deletingHabitRoutineCount > 1 && activeSet);
  const lastSharedDeleteRef = useRef<{ habit: DailyHabit; count: number; routineName: string } | null>(null);
  if (isSharedDeleteOpen && deletingHabit && activeSet) {
    lastSharedDeleteRef.current = {
      habit: deletingHabit,
      count: deletingHabitRoutineCount,
      routineName: activeSet.name,
    };
  }
  const sharedDeleteTransition = useModalTransition(isSharedDeleteOpen);
  const sharedDeleteDisplay = lastSharedDeleteRef.current;

  const handleRemoveHabitFromActiveRoutine = async () => {
    if (!user || !deletingHabit || !activeSet) return;
    try {
      setIsDeleteActionBusy(true);
      const updated = await removeHabitFromRoutine(deletingHabit, activeSet.id);
      captureTodayHabitsFlip();
      setHabits((prev) => prev.map((h) => (h.id === updated.id ? updated : h)));
      setDeletingHabitId(null);
      playDeleteSound();
      refreshAnalytics();
      showToast(
        pick(`Removed "${deletingHabit.title}" from ${activeSet.name}`, `นำ "${deletingHabit.title}" ออกจาก ${activeSet.name} แล้ว`),
        'success'
      );
    } catch (err) {
      showToast('Failed to remove habit from routine.', 'error');
      console.error('Error removing habit from routine:', err);
    } finally {
      setIsDeleteActionBusy(false);
    }
  };

  const handleDeleteHabit = async () => {
    if (!user || !deletingHabitId) return;
    try {
      setIsDeleteActionBusy(true);
      await deleteDailyHabit(deletingHabitId);
      captureTodayHabitsFlip();
      setHabits((prev) => prev.filter((h) => h.id !== deletingHabitId));
      setDeletingHabitId(null);
      playDeleteSound();
      refreshAnalytics();
    } catch (err) {
      showToast('Failed to delete habit. Please try again.', 'error');
      console.error('Error deleting habit:', err);
    } finally {
      setIsDeleteActionBusy(false);
    }
  };

  const handleBulkDeleteHabits = async (habitIds: string[]) => {
    if (habitIds.length === 0) return;
    const currentSetId = activeSetIdRef.current;
    try {
      const toDeleteIds: string[] = [];
      const toUnlinkHabits: DailyHabit[] = [];

      habitIds.forEach((id) => {
        const h = habitsRef.current.find((item) => item.id === id);
        if (!h) return;
        const setIds = getHabitSetIds(h);
        if (currentSetId && setIds.length > 1 && setIds.includes(currentSetId)) {
          toUnlinkHabits.push(h);
        } else {
          toDeleteIds.push(id);
        }
      });

      const [unlinkedResults] = await Promise.all([
        currentSetId
          ? Promise.all(toUnlinkHabits.map((h) => removeHabitFromRoutine(h, currentSetId)))
          : Promise.resolve([] as DailyHabit[]),
        Promise.all(toDeleteIds.map((id) => deleteDailyHabit(id))),
      ]);

      const deletedSet = new Set(toDeleteIds);
      const unlinkedMap = new Map(unlinkedResults.map((h) => [h.id, h]));

      setHabits((prev) =>
        prev
          .filter((h) => !deletedSet.has(h.id))
          .map((h) => unlinkedMap.get(h.id) || h)
      );
      playDeleteSound();
      if (toUnlinkHabits.length > 0 && toDeleteIds.length > 0) {
        showToast(
          pick(
            `Removed ${toUnlinkHabits.length} shared & deleted ${toDeleteIds.length} habit(s).`,
            `นำออก ${toUnlinkHabits.length} รายการ และลบถาวร ${toDeleteIds.length} รายการ`
          ),
          'success'
        );
      } else if (toUnlinkHabits.length > 0) {
        showToast(
          pick(
            `Removed ${toUnlinkHabits.length} shared habit(s) from this routine.`,
            `นำ ${toUnlinkHabits.length} กิจวัตรที่ใช้ร่วมกันออกจาก Routine นี้แล้ว`
          ),
          'success'
        );
      } else {
        showToast(pick(`Deleted ${toDeleteIds.length} habit(s).`, `ลบ ${toDeleteIds.length} กิจวัตรเรียบร้อย`), 'success');
      }
      refreshAnalytics();
    } catch (err) {
      showToast('Bulk delete failed. Please try again.', 'error');
      console.error('Error bulk deleting habits:', err);
      await loadHabits();
    }
  };

  const getTimelineHabitColor = useCallback(
    (id: string) => {
      const h = activeRoutineHabits.find((item) => item.id === id);
      return h ? getHabitColorHex(h, habits) : '#A78BFA';
    },
    [activeRoutineHabits, habits]
  );

  const hasActiveFilters = searchQuery.trim().length > 0 || statusFilter !== 'all';

  if (authLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 md:pt-6 pb-8 md:pb-12">
        <div className="glass-card p-8 md:p-12 text-center">
          <div className="flex justify-center mb-3">
            <div className="w-8 h-8 border-4 border-purple-200 border-t-purple-600 rounded-full animate-spin" />
          </div>
          <p className="text-gray-600">{t.common.loadingAccount}</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">{t.common.pleaseSignIn}</h2>
          <p className="text-gray-600">{pick('Sign in to view and manage your daily habits.', 'กรุณาเข้าสู่ระบบเพื่อจัดการกิจวัตรประจำวัน')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-3.5 sm:pt-4 md:pt-2 pb-6 md:pb-12">
      <div className="max-w-3xl lg:max-w-6xl xl:max-w-7xl mx-auto px-3 sm:px-6">
        {/* Hero Dashboard Overview Banner */}
        <div className="hero-banner-compact glass-card p-4 sm:p-5 mb-4 sm:mb-5 bg-gradient-to-br from-[#3b0764] via-[#581c87] to-[#701a75] text-white rounded-3xl border border-pink-400/30 shadow-xl shadow-fuchsia-950/40 relative overflow-hidden">
          <div className="absolute -right-12 -bottom-12 w-48 h-48 bg-pink-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -left-12 -top-12 w-48 h-48 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col gap-3.5">
            {/* Row 1: Title + Primary Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 border border-white/25 backdrop-blur-md shadow-2xs shrink-0">
                  <Flame className="w-5 h-5 text-amber-300 animate-pulse" />
                </div>
                <div className="min-w-0 flex items-center gap-2 flex-wrap">
                  <h1 className="hero-banner-title text-lg sm:text-2xl font-black text-white tracking-tight">
                    {t.habits.title}
                  </h1>
                  {isAllDoneToday && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/25 border border-emerald-300/45 text-emerald-200 text-[10.5px] font-extrabold">
                      <Sparkles className="w-3 h-3 text-emerald-300" />
                      {t.habits.allDoneToday}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsWeeklyModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-xl backdrop-blur-md transition-all text-xs sm:text-sm font-bold whitespace-nowrap shadow-2xs"
                  title={t.habits.weeklyTimetableTitle}
                >
                  <CalendarRange className="w-4 h-4 text-purple-200" />
                  <span>{t.habits.timetable}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddModalInitialTab('new');
                    setIsAddModalOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 sm:py-2.5 bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white rounded-xl shadow-[0_8px_20px_rgba(244,63,94,0.3)] hover:shadow-[0_12px_28px_rgba(244,63,94,0.4)] hover:-translate-y-0.5 transition-all text-xs sm:text-sm font-extrabold whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>{t.habits.addHabit}</span>
                </button>
              </div>
            </div>

            {/* Row 2: 4-KPI Strip + Embedded Today Progress Bar */}
            <div className="hero-banner-stats bg-white/10 backdrop-blur-md p-2.5 sm:p-3 rounded-2xl border border-white/15 space-y-2.5">
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2 text-center">
                <div className="px-1 min-w-0">
                  <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                    {t.habits.today}
                  </div>
                  <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-amber-300">
                    {scheduledTodayCount}
                  </div>
                </div>
                <div className="px-1 border-l border-white/15 min-w-0">
                  <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                    {t.habits.done}
                  </div>
                  <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 hidden sm:inline shrink-0" />
                    <span>{completedTodayCount}</span>
                  </div>
                </div>
                <div className="px-1 border-l border-white/15 min-w-0">
                  <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                    {t.habits.left}
                  </div>
                  <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-white">
                    {remainingTodayCount}
                  </div>
                </div>
                <div className="px-1 border-l border-white/15 min-w-0">
                  <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                    {t.habits.progress}
                  </div>
                  <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-pink-300">
                    {todayPercent}%
                  </div>
                </div>
              </div>

              <div className="w-full h-2 rounded-full bg-black/25 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isAllDoneToday
                      ? 'bg-gradient-to-r from-emerald-400 to-teal-300'
                      : 'bg-gradient-to-r from-amber-300 via-pink-400 to-fuchsia-400'
                  }`}
                  style={{ width: `${scheduledTodayCount === 0 ? 100 : todayPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Streamlined Glass Toolbar (Desktop: 1 single row | Mobile: 2 slim rows + Filter drawer) */}
        <div className="relative z-20 mb-4 sm:mb-5 glass-card rounded-2xl border border-purple-200/70 bg-white/95 p-2 sm:p-2.5 flex flex-col gap-2">
          <div className="flex flex-col lg:flex-row lg:items-center gap-2">
            {/* Row 1 on mobile: Routine + View Switcher */}
            <div className="flex items-center gap-1.5 sm:gap-2 lg:shrink-0">
              {/* Segmented View Switcher */}
              <div className="flex items-center gap-0.5 bg-purple-50/80 rounded-xl p-1 shrink-0 order-2 lg:order-1">
                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => setViewMode('list')}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    viewMode === 'list' || viewMode === 'timeline'
                      ? 'lg:bg-purple-600 lg:text-white lg:shadow-2xs ' +
                        (viewMode === 'list'
                          ? 'bg-purple-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:bg-white/80')
                      : 'text-slate-600 hover:bg-white/80'
                  }`}
                  aria-pressed={viewMode === 'list'}
                  aria-label="List view"
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.common.list}</span>
                </button>

                {/* Mobile / Tablet Timeline tab */}
                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => setViewMode('timeline')}
                  className={`lg:hidden inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    viewMode === 'timeline'
                      ? 'bg-purple-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-white/80'
                  }`}
                  aria-pressed={viewMode === 'timeline'}
                  aria-label="Timeline view"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.common.timeline}</span>
                </button>

                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => setViewMode('table')}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    viewMode === 'table'
                      ? 'bg-purple-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-white/80'
                  }`}
                  aria-pressed={viewMode === 'table'}
                  aria-label="Table view"
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.common.table}</span>
                </button>
              </div>

              {/* Routine Selector (Manage Routines tucked cleanly inside dropdown!) */}
              <RoutineSelectorDropdown
                habitSets={sortedHabitSets}
                selectedSetId={activeSetId}
                onSelect={handleSelectActiveSet}
                headerLabel={t.habits.selectRoutine}
                onManage={() => setIsManageSetsModalOpen(true)}
                manageLabel={t.habits.manageRoutines}
                className="flex-1 lg:w-44 lg:flex-initial order-1 lg:order-2"
              />
            </div>

            {/* Desktop Inline Status Pills (borderless soft pills) */}
            <div className="hidden lg:flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-sound="switch"
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  statusFilter === 'all'
                    ? 'bg-purple-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-purple-50 hover:text-purple-900'
                }`}
              >
                {t.habits.filterAll} ({activeRoutineHabits.length})
              </button>
              <button
                type="button"
                data-sound="switch"
                onClick={() => setStatusFilter(statusFilter === 'pending' ? 'all' : 'pending')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  statusFilter === 'pending'
                    ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-purple-50 hover:text-purple-900'
                }`}
              >
                {t.habits.filterLeft} ({remainingTodayCount})
              </button>
              <button
                type="button"
                data-sound="switch"
                onClick={() => setStatusFilter(statusFilter === 'done' ? 'all' : 'done')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  statusFilter === 'done'
                    ? 'bg-emerald-500 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                }`}
              >
                {t.habits.filterDone} ({completedTodayCount})
              </button>
            </div>

            {/* Search + Mobile Filter Toggle */}
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-purple-500 pointer-events-none" />
                <input
                  aria-label="Search habits"
                  placeholder={t.habits.searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pr-8 bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-transparent focus:border-purple-300 rounded-xl text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all"
                  style={{ paddingLeft: '2.1rem' }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-purple-600 p-1 rounded-lg"
                    title={t.common.clear}
                    aria-label={t.common.clear}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                data-sound="switch"
                onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
                aria-expanded={isMobileFiltersOpen}
                className={`lg:hidden h-9 px-2.5 sm:px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors shrink-0 ${
                  isMobileFiltersOpen || statusFilter !== 'all'
                    ? 'bg-purple-600 text-white shadow-2xs'
                    : 'bg-purple-50/80 text-purple-700 hover:bg-purple-100'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{t.common.filter}</span>
                {statusFilter !== 'all' && (
                  <span className="px-1.5 py-0.5 rounded-full bg-white/25 text-[10px] leading-none font-black">
                    1
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Mobile Collapsible Filter Drawer */}
          {isMobileFiltersOpen && (
            <div className="lg:hidden pt-2 border-t border-purple-100/80 flex items-center justify-between gap-2 modal-enter">
              <div className="flex items-center gap-1 overflow-x-auto">
                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => setStatusFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                    statusFilter === 'all'
                      ? 'bg-purple-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-purple-50'
                  }`}
                >
                  {t.habits.filterAll} ({activeRoutineHabits.length})
                </button>
                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => setStatusFilter(statusFilter === 'pending' ? 'all' : 'pending')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                    statusFilter === 'pending'
                      ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-purple-50'
                  }`}
                >
                  {t.habits.filterLeft} ({remainingTodayCount})
                </button>
                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => setStatusFilter(statusFilter === 'done' ? 'all' : 'done')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                    statusFilter === 'done'
                      ? 'bg-emerald-500 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-emerald-50'
                  }`}
                >
                  {t.habits.filterDone} ({completedTodayCount})
                </button>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                  className="text-xs font-bold text-purple-600 shrink-0 px-1.5"
                >
                  {t.common.reset}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Content Section */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 space-y-3">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="glass-card p-4 sm:p-5 space-y-2.5">
                  <div className="flex items-center gap-3">
                    <div className="h-6 w-6 rounded-xl skeleton-shimmer shrink-0" />
                    <div className="h-5 w-2/3 sm:w-1/3 rounded-lg skeleton-shimmer" />
                  </div>
                  <div className="flex items-center gap-2 pl-9">
                    <div className="h-5 w-24 rounded-md skeleton-shimmer" />
                    <div className="h-5 w-20 rounded-md skeleton-shimmer" />
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden lg:block lg:col-span-5 h-96 rounded-2xl skeleton-shimmer border border-purple-100/80" />
          </div>
        ) : loadError && habits.length === 0 ? (
          <div className="glass-card p-6 md:p-10 text-center">
            <h2 className="text-lg md:text-xl font-semibold text-gray-800 mb-2">
              {pick('Habits unavailable', 'โหลดกิจวัตรไม่สำเร็จ')}
            </h2>
            <p className="text-gray-600 mb-5">{loadError}</p>
            <button
              type="button"
              onClick={loadHabits}
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-gradient-to-r from-purple-600 to-pink-500 text-white font-semibold hover:from-purple-700 hover:to-pink-600 transition"
            >
              {t.common.retry}
            </button>
          </div>
        ) : activeRoutineHabits.length === 0 ? (
          <div className="glass-card p-6 sm:p-10 text-center rounded-2xl border border-purple-200/75 bg-white/95">
            <div className="mb-3 flex justify-center">
              <Activity className="h-10 w-10 md:h-12 md:w-12 text-purple-300" />
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-gray-800 mb-1.5">
              {t.habits.noHabitsInRoutine}
            </h3>
            <p className="text-xs sm:text-sm text-gray-500 mb-4">
              {habits.length > 0
                ? t.habits.noHabitsLibraryDesc
                : t.habits.noHabitsInRoutineDesc}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {habits.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAddModalInitialTab('existing');
                    setIsAddModalOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-800 text-sm font-bold transition"
                >
                  <Library className="w-4 h-4" />
                  <span>{t.habits.addFromLibrary}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAddModalInitialTab('new');
                  setIsAddModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 text-white text-sm font-bold hover:from-purple-700 hover:to-pink-600 shadow-md transition"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>{t.habits.addNewHabit}</span>
              </button>
            </div>
          </div>
        ) : viewMode === 'table' ? (
          /* FULL-WIDTH TABLE VIEW */
          <HabitsTable
            habits={filteredRoutineHabits}
            allHabits={habits}
            todayDate={todayDate}
            todayDayIndex={todayDayIndex}
            onToggleCompletion={handleToggleHabit}
            onProgressChange={handleProgressChange}
            onEdit={handleEditHabit}
            onDelete={setDeletingHabitId}
            onBulkDelete={handleBulkDeleteHabits}
          />
        ) : (
          /* DESKTOP SPLIT WORKSPACE (Checklist Left + Sticky Timeline Right) & MOBILE TABBED VIEW */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 xl:gap-5 items-start">
            {/* LEFT COLUMN: Habits Checklist (Hidden only on mobile when Timeline tab is active) */}
            <div
              className={`lg:col-span-7 min-w-0 space-y-5 ${
                viewMode === 'timeline' ? 'hidden lg:block' : 'block'
              }`}
            >
              {/* Today's Scheduled Habits */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs sm:text-sm font-extrabold text-purple-950 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-purple-600" />
                    <span>{t.habits.todaysScheduled}</span>
                    <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-white/85 text-purple-900 border border-purple-200/90 shadow-2xs">
                      {habitsDueToday.length}
                    </span>
                  </h3>

                  {scheduledTodayCount > 0 && (
                    <span
                      className={`text-xs font-bold ${
                        isAllDoneToday ? 'text-emerald-700' : 'text-purple-900/80'
                      }`}
                    >
                      {isAllDoneToday
                        ? t.habits.allDoneShort
                        : `${completedTodayCount}/${scheduledTodayCount} ${t.habits.done}`}
                    </span>
                  )}
                </div>

                {habitsDueToday.length === 0 ? (
                  hasActiveFilters ? (
                    <div className="glass-card p-6 text-center rounded-2xl border border-purple-100 bg-white/95">
                      <Search className="w-7 h-7 text-purple-300 mx-auto mb-2" />
                      <p className="text-sm font-bold text-slate-700">
                        {t.habits.noHabitsMatch}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('all');
                        }}
                        className="mt-2.5 px-3.5 py-1.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-800 text-xs font-bold transition"
                      >
                        {t.common.resetFilters}
                      </button>
                    </div>
                  ) : (
                    <div className="glass-card p-6 sm:p-8 text-center bg-gradient-to-b from-purple-50/50 via-pink-50/30 to-white rounded-2xl border border-dashed border-purple-200/90 shadow-2xs">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-pink-500 text-white flex items-center justify-center mx-auto mb-3 shadow-md shadow-amber-500/20">
                        <Sun className="w-6 h-6 text-white" />
                      </div>
                      <h4 className="text-sm sm:text-base font-extrabold text-gray-900 mb-1">
                        {t.habits.freeDayTitle}
                      </h4>
                      <p className="text-xs text-gray-600 max-w-sm mx-auto font-medium">
                        {t.habits.freeDayDesc}
                      </p>
                    </div>
                  )
                ) : (
                  <div ref={todayHabitsListRef} className="space-y-2.5 list-stagger">
                    {habitsDueToday.map((habit) => (
                      <HabitCard
                        key={habit.id}
                        habit={habit}
                        todayDate={todayDate}
                        todayDayIndex={todayDayIndex}
                        isHappeningNow={happeningNowIds.has(habit.id)}
                        isUpNext={habit.id === upNextHabitId}
                        colorHex={getHabitColorHex(habit, habits)}
                        onToggleCompletion={handleToggleHabit}
                        onProgressChange={handleProgressChange}
                        onEdit={handleEditHabit}
                        onDelete={setDeletingHabitId}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Collapsible Other Days Section */}
              {habitsOtherDays.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    data-sound="switch"
                    onClick={() => setIsOtherDaysExpanded((prev) => !prev)}
                    aria-expanded={isOtherDaysExpanded}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded-xl hover:bg-white/60 transition text-left"
                  >
                    <span className="text-xs sm:text-sm font-bold text-purple-950/80 flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-purple-700" />
                      <span>{t.habits.scheduledOtherDays}</span>
                      <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-white/85 text-purple-900 border border-purple-200/90">
                        {habitsOtherDays.length}
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-purple-700 transition-transform duration-200 ${
                        isOtherDaysExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <SmoothCollapse isOpen={isOtherDaysExpanded} durationMs={240}>
                    <div className="space-y-2.5 pt-0.5">
                      {habitsOtherDays.map((habit) => (
                        <HabitCard
                          key={habit.id}
                          habit={habit}
                          todayDate={todayDate}
                          todayDayIndex={todayDayIndex}
                          colorHex={getHabitColorHex(habit, habits)}
                          onToggleCompletion={handleToggleHabit}
                          onProgressChange={handleProgressChange}
                          onEdit={handleEditHabit}
                          onDelete={setDeletingHabitId}
                        />
                      ))}
                    </div>
                  </SmoothCollapse>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Sticky Live Daily Timeline (Mounted only on Desktop or when mobile Timeline tab is active) */}
            {(isDesktop || viewMode === 'timeline') && (
              <div
                className={`lg:col-span-5 lg:sticky lg:top-20 ${
                  viewMode === 'timeline' ? 'block' : 'hidden lg:block'
                }`}
              >
                <HabitTimeline
                  habits={activeRoutineHabits}
                  todayDate={todayDate}
                  todayDayIndex={todayDayIndex}
                  nowMinutes={nowMinutes}
                  getHabitColor={getTimelineHabitColor}
                  onToggleCompletion={handleToggleHabit}
                  onEditHabit={handleEditHabit}
                />
              </div>
            )}
          </div>
        )}

        {/* Isolated Add & Edit Habit Modals */}
        <HabitFormModal
          isOpen={isAddModalOpen}
          mode="add"
          initialAddTab={addModalInitialTab}
          allHabits={habits}
          sortedHabitSets={sortedHabitSets}
          activeSetId={activeSetId}
          onClose={() => setIsAddModalOpen(false)}
          onSubmit={handleCreateHabitSubmit}
          onAddExisting={handleAddExistingHabits}
        />
        <HabitFormModal
          isOpen={Boolean(editingHabit)}
          mode="edit"
          initialHabit={editingHabit}
          allHabits={habits}
          sortedHabitSets={sortedHabitSets}
          activeSetId={activeSetId}
          onClose={() => setEditingHabit(null)}
          onSubmit={handleSaveEditSubmit}
        />

        {/* Delete / Remove from Routine Modal */}
        {sharedDeleteTransition.shouldRender && sharedDeleteDisplay && (
          createPortal(
            <div
              className={`${sharedDeleteTransition.backdropClass} fixed inset-0 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center z-[10000] p-4`}
              onClick={(e) => {
                if (e.target === e.currentTarget && !isDeleteActionBusy) setDeletingHabitId(null);
              }}
            >
              <div className={`${sharedDeleteTransition.panelClass} w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-purple-100 overflow-hidden p-5 space-y-4`}>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                    <Unlink className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900">{t.habits.removeOrDeleteTitle}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      <span className="font-bold text-slate-800">&ldquo;{sharedDeleteDisplay.habit.title}&rdquo;</span>{' '}
                      {pick(`is shared across ${sharedDeleteDisplay.count} routines.`, `ถูกใช้งานร่วมกันใน ${sharedDeleteDisplay.count} Routine`)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={isDeleteActionBusy}
                    onClick={handleRemoveHabitFromActiveRoutine}
                    className="w-full text-left p-3 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 transition disabled:opacity-50"
                  >
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-purple-900">
                      <Unlink className="w-4 h-4 text-purple-600 shrink-0" />
                      <span className="truncate">{t.habits.removeFromRoutine} &ldquo;{sharedDeleteDisplay.routineName}&rdquo;</span>
                    </div>
                    <p className="text-[11px] text-purple-700/85 mt-0.5 pl-6">
                      {t.habits.removeFromRoutineDesc}
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={isDeleteActionBusy}
                    onClick={handleDeleteHabit}
                    className="w-full text-left p-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 transition disabled:opacity-50"
                  >
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-rose-700">
                      <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>{t.habits.deletePermanently}</span>
                    </div>
                    <p className="text-[11px] text-rose-600/85 mt-0.5 pl-6">
                      {t.habits.deletePermanentlyDesc}
                    </p>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isDeleteActionBusy}
                  onClick={() => setDeletingHabitId(null)}
                  className="w-full min-h-[38px] rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                >
                  {t.common.cancel}
                </button>
              </div>
            </div>,
            document.body
          )
        )}

        <ConfirmDialog
          isOpen={Boolean(deletingHabitId) && !isSharedDeleteOpen}
          title={t.habits.deleteHabitTitle}
          description={t.habits.deleteHabitDesc}
          confirmLabel={t.common.delete}
          tone="danger"
          onCancel={() => setDeletingHabitId(null)}
          onConfirm={handleDeleteHabit}
        />

        {/* Weekly Schedule Modal */}
        <WeeklyScheduleModal
          isOpen={isWeeklyModalOpen}
          onClose={() => setIsWeeklyModalOpen(false)}
          habits={activeRoutineHabits}
          onEditHabit={handleEditHabit}
        />

        {/* Manage Routine Presets Modal */}
        <ManageHabitSetsModal
          isOpen={isManageSetsModalOpen}
          onClose={() => setIsManageSetsModalOpen(false)}
          habitSets={sortedHabitSets}
          habits={habits}
          activeSetId={activeSetId}
          onSelectActiveSet={handleSelectActiveSet}
          onCreateSet={handleCreateSet}
          onUpdateSet={handleUpdateSet}
          onDeleteSet={handleDeleteSet}
          onReorderSets={handleReorderSets}
          onMergeDuplicateGroup={handleMergeDuplicateGroup}
        />
      </div>
    </div>
  );
}
