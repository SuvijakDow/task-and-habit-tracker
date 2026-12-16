import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpDown,
  Award,
  CheckCircle2,
  ChevronDown,
  Flame,
  ListChecks,
  Minimize2,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDataRefresh } from '@/context/DataRefreshContext';
import {
  deleteDailyHabit,
  getUserDailyHabits,
  HabitDateStatus,
  resetHabitData,
  updateHabitDateStatus,
} from '@/services/habitService';
import { getUserHabitSets } from '@/services/habitSetService';
import { getUserTasks } from '@/services/taskService';
import { getUserCategories } from '@/services/categoryService';
import { getUserTaskPresets } from '@/services/taskPresetService';
import { Category, DailyHabit, getHabitSetIds, HabitSet, sortByCreationAndOrder, Task, TaskPreset } from '@/types';
import { getHabitColorHex } from '@/utils/colorUtils';
import { FlipSnapshot, captureFlipSnapshot, playFlipSnapshot } from '@/utils/flipAnimation';
import { resolveHabitForRoutine } from '@/utils/habitSchedule';
import {
  computeHabitMetrics,
  HabitComputedMetrics,
} from '@/utils/habitStats';
import { computeTaskAnalytics } from '@/utils/taskStats';
import {
  playActionSound,
  playDeleteSound,
  playErrorSound,
  playSuccessSound,
} from '@/utils/audio';
import { HabitAnalyticsCard } from '@/components/analytics/HabitAnalyticsCard';
import { HabitsOverviewBento } from '@/components/analytics/HabitsOverviewBento';
import { TasksAnalyticsView } from '@/components/analytics/TasksAnalyticsView';
import { RoutineSelectorDropdown } from '@/components/habits/RoutineSelectorDropdown';
import { EditHabitHistoryModal } from '@/components/modals/EditHabitHistoryModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { showToast } from '@/components/ui/Toast';
import { useLanguage } from '@/context/LanguageContext';

type AnalyticsMode = 'habits' | 'tasks';
type HabitSortOption = 'schedule' | 'consistency_desc' | 'consistency_asc' | 'streak_desc' | 'best_streak_desc';
type HabitTierFilter = 'all' | 'master' | 'focus';

export function AnalyticsPage() {
  const { user } = useAuth();
  const { registerRefreshAnalytics, refreshHabits } = useDataRefresh();
  const { lang, t, pick } = useLanguage();

  const sortOptions = useMemo<Array<{ value: HabitSortOption; label: string }>>(
    () => [
      { value: 'schedule', label: t.analytics.sortSchedule },
      { value: 'consistency_desc', label: t.analytics.sortConsistencyDesc },
      { value: 'consistency_asc', label: t.analytics.sortConsistencyAsc },
      { value: 'streak_desc', label: t.analytics.sortStreakDesc },
      { value: 'best_streak_desc', label: t.analytics.sortBestStreakDesc },
    ],
    [t]
  );

  const [activeMode, setActiveMode] = useState<AnalyticsMode>('habits');

  // Habits data
  const [habits, setHabits] = useState<DailyHabit[]>([]);
  const [habitSets, setHabitSets] = useState<HabitSet[]>([]);
  const [selectedSetId, setSelectedSetId] = useState<string>('');

  // Tasks data
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [taskPresets, setTaskPresets] = useState<TaskPreset[]>([]);
  const [selectedTaskPresetId, setSelectedTaskPresetId] = useState<string>('');

  // Loading & UI state
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetTargetHabit, setResetTargetHabit] = useState<DailyHabit | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [editingHistory, setEditingHistory] = useState<{
    habit: DailyHabit;
    dateString: string;
  } | null>(null);

  // Habit filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [isHabitPickerOpen, setIsHabitPickerOpen] = useState(false);
  const [sortBy, setSortBy] = useState<HabitSortOption>('schedule');
  const [tierFilter, setTierFilter] = useState<HabitTierFilter>('all');
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [isCleanupConfirmOpen, setIsCleanupConfirmOpen] = useState(false);
  const [isCleaningOrphans, setIsCleaningOrphans] = useState(false);
  const [expandedHeatmapIds, setExpandedHeatmapIds] = useState<Set<string>>(() => new Set());
  const habitCardsContainerRef = useRef<HTMLDivElement>(null);
  const pendingFlipRef = useRef<{ snapshot: FlipSnapshot; priorityId: string | null } | null>(null);
  const [isDesktopTwoCol, setIsDesktopTwoCol] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e: MediaQueryListEvent) => setIsDesktopTwoCol(e.matches);
    setIsDesktopTwoCol(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useLayoutEffect(() => {
    const pending = pendingFlipRef.current;
    if (!pending) return;
    pendingFlipRef.current = null;

    let scrollTarget: HTMLElement | null = null;
    if (pending.priorityId && expandedHeatmapIds.has(pending.priorityId)) {
      const el = habitCardsContainerRef.current?.querySelector<HTMLElement>(
        `[data-habit-card-id="${pending.priorityId}"]`
      );
      if (el) {
        const finalRect = el.getBoundingClientRect();
        if (finalRect.top < 76 || finalRect.bottom > window.innerHeight - 24) {
          scrollTarget = el;
        }
      }
    }

    playFlipSnapshot(habitCardsContainerRef.current, pending.snapshot, {
      duration: 380,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      borderRadiusPx: 16,
      priorityId: pending.priorityId,
    });

    if (scrollTarget) {
      scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [expandedHeatmapIds]);

  const handleToggleFullHeatmap = useCallback((habitId: string) => {
    const snapshot = captureFlipSnapshot(habitCardsContainerRef.current);
    if (snapshot) {
      pendingFlipRef.current = { snapshot, priorityId: habitId };
    }

    setExpandedHeatmapIds((prev) => {
      const next = new Set(prev);
      if (next.has(habitId)) {
        next.delete(habitId);
      } else {
        next.add(habitId);
      }
      return next;
    });
  }, []);

  const loadAnalytics = useCallback(
    async (showLoadingSpinner = true) => {
      if (!user) return;
      try {
        if (showLoadingSpinner) setLoading(true);
        else setIsSyncing(true);
        setError(null);

        const [fetchedHabits, sets, fetchedTasks, fetchedCategories, fetchedPresets] =
          await Promise.all([
            getUserDailyHabits(user.uid),
            getUserHabitSets(user.uid),
            getUserTasks(user.uid),
            getUserCategories(user.uid),
            getUserTaskPresets(user.uid),
          ]);

        setHabits(fetchedHabits.sort((a, b) => a.startTime.localeCompare(b.startTime)));
        setHabitSets(sets);
        setTasks(fetchedTasks);
        setCategories(fetchedCategories);
        setTaskPresets(fetchedPresets);

        if (sets.length > 0) {
          setSelectedSetId((prev) => {
            if (prev === 'all') return 'all';
            if (prev && sets.some((s) => s.id === prev)) return prev;
            const activeSet = sets.find((s) => s.isActive) || sets[0];
            return activeSet ? activeSet.id : 'all';
          });
        }

        if (fetchedPresets.length > 0) {
          setSelectedTaskPresetId((prev) => {
            if (prev === 'all') return 'all';
            if (prev && fetchedPresets.some((p) => p.id === prev)) return prev;
            const activePreset = fetchedPresets.find((p) => p.isActive) || fetchedPresets[0];
            return activePreset ? activePreset.id : 'all';
          });
        } else {
          setSelectedTaskPresetId('all');
        }
      } catch (loadError) {
        setError('Could not load analytics. Refresh and try again.');
        console.error('Error fetching analytics:', loadError);
      } finally {
        if (showLoadingSpinner) setLoading(false);
        setIsSyncing(false);
      }
    },
    [user]
  );

  useEffect(() => {
    if (!user) {
      setHabits([]);
      setTasks([]);
      setError(null);
      setLoading(false);
      return;
    }
    loadAnalytics(true);
  }, [user, loadAnalytics]);

  useEffect(() => {
    registerRefreshAnalytics(() => {
      loadAnalytics(false);
    });
  }, [registerRefreshAnalytics, loadAnalytics]);

  useEffect(() => {
    if (!isSortOpen && !isHabitPickerOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (isSortOpen && !target.closest('.analytics-sort-dropdown')) {
        setIsSortOpen(false);
      }
      if (isHabitPickerOpen && !target.closest('.analytics-habit-combobox')) {
        setIsHabitPickerOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSortOpen(false);
        setIsHabitPickerOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSortOpen, isHabitPickerOpen]);

  // Optimistic reset handler
  const handleResetConfirm = async () => {
    if (!resetTargetHabit) return;
    const targetId = resetTargetHabit.id;
    const previousHabits = habits;
    const now = new Date();

    setIsResetting(true);
    setHabits((prev) =>
      prev.map((h) =>
        h.id === targetId
          ? {
            ...h,
            completedDates: [],
            notScheduledDates: [],
            dailyProgress: {},
            dailyTargets: {},
            trackingStartDate: now,
            updatedAt: now,
          }
          : h
      )
    );
    playDeleteSound();

    try {
      await resetHabitData(targetId);
      refreshHabits();
      showToast(pick('Habit history reset successfully', 'รีเซ็ตข้อมูลกิจวัตรเรียบร้อย'), 'success');
    } catch (err) {
      console.error('Error resetting habit:', err);
      setHabits(previousHabits);
      playErrorSound();
      showToast(pick('Failed to reset habit history', 'รีเซ็ตข้อมูลไม่สำเร็จ'), 'error');
    } finally {
      setIsResetting(false);
      setResetTargetHabit(null);
    }
  };

  const handleEditHistoryDate = useCallback((habit: DailyHabit, dateString: string) => {
    setEditingHistory({ habit, dateString });
  }, []);

  // Optimistic history status edit handler
  const handleSaveHistoryStatus = async (
    habitId: string,
    dateString: string,
    newStatus: HabitDateStatus,
    progressValue?: number
  ) => {
    const previousHabits = habits;
    const rawTargetHabit = habits.find((h) => h.id === habitId);
    const activeHabitSet = habitSets.find((s) => s.isActive);
    const resolveSetId =
      selectedSetId && selectedSetId !== 'all' ? selectedSetId : activeHabitSet?.id;
    const resolvedTargetHabit = rawTargetHabit
      ? resolveHabitForRoutine(rawTargetHabit, resolveSetId)
      : undefined;
    const effectiveTargetValue =
      rawTargetHabit?.dailyTargets?.[dateString] ?? resolvedTargetHabit?.targetValue;

    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        let completedDates = [...(h.completedDates || [])];
        let notScheduledDates = [...(h.notScheduledDates || [])];
        const dailyProgress = { ...(h.dailyProgress || {}) };
        const dailyTargets = { ...(h.dailyTargets || {}) };
        const targetValue = effectiveTargetValue;

        if (newStatus === 'completed') {
          if (!completedDates.includes(dateString)) completedDates.push(dateString);
          notScheduledDates = notScheduledDates.filter((d) => d !== dateString);
          if (targetValue && targetValue > 0) {
            dailyProgress[dateString] = progressValue !== undefined ? progressValue : targetValue;
            dailyTargets[dateString] = targetValue;
          }
        } else if (newStatus === 'not_scheduled') {
          completedDates = completedDates.filter((d) => d !== dateString);
          if (!notScheduledDates.includes(dateString)) notScheduledDates.push(dateString);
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

        return {
          ...h,
          completedDates,
          notScheduledDates,
          dailyProgress,
          dailyTargets,
          updatedAt: new Date(),
        };
      })
    );

    if (newStatus === 'completed') {
      playSuccessSound();
    } else {
      playActionSound();
    }

    try {
      await updateHabitDateStatus(
        habitId,
        dateString,
        newStatus,
        progressValue,
        effectiveTargetValue
      );
      refreshHabits();
      showToast(pick('Habit history status updated', 'อัปเดตประวัติย้อนหลังแล้ว'), 'success');
    } catch (err) {
      console.error('Error updating habit date status:', err);
      setHabits(previousHabits);
      playErrorSound();
      showToast(pick('Failed to update habit status', 'อัปเดตสถานะไม่สำเร็จ'), 'error');
      throw err;
    }
  };

  const sortedHabitSets = useMemo(() => sortByCreationAndOrder(habitSets), [habitSets]);

  const validHabitSetIds = useMemo(() => new Set(habitSets.map((s) => s.id)), [habitSets]);

  // Identify orphaned habits left behind from previously deleted routines
  const { activeHabits, orphanedHabits } = useMemo(() => {
    if (habitSets.length === 0) {
      return { activeHabits: habits, orphanedHabits: [] as DailyHabit[] };
    }
    const valid: DailyHabit[] = [];
    const orphans: DailyHabit[] = [];
    for (const h of habits) {
      const setIds = getHabitSetIds(h);
      if (setIds.length === 0 || setIds.some((id) => validHabitSetIds.has(id))) {
        valid.push(h);
      } else {
        orphans.push(h);
      }
    }
    return { activeHabits: valid, orphanedHabits: orphans };
  }, [habits, habitSets.length, validHabitSetIds]);

  const handleCleanupOrphans = async () => {
    if (orphanedHabits.length === 0) return;
    const orphanIds = new Set(orphanedHabits.map((h) => h.id));
    const previousHabits = habits;

    setIsCleaningOrphans(true);
    setHabits((prev) => prev.filter((h) => !orphanIds.has(h.id)));
    playDeleteSound();

    try {
      await Promise.all(orphanedHabits.map((h) => deleteDailyHabit(h.id)));
      refreshHabits();
      showToast(
        pick(
          `Cleaned up ${orphanedHabits.length} leftover habit${orphanedHabits.length > 1 ? 's' : ''}`,
          `ล้างกิจวัตรตกค้าง ${orphanedHabits.length} รายการเรียบร้อย`
        ),
        'success'
      );
    } catch (err) {
      console.error('Error cleaning up orphaned habits:', err);
      setHabits(previousHabits);
      playErrorSound();
      showToast(pick('Failed to clean up leftover habits', 'ล้างข้อมูลตกค้างไม่สำเร็จ'), 'error');
    } finally {
      setIsCleaningOrphans(false);
      setIsCleanupConfirmOpen(false);
    }
  };

  const filteredHabits = useMemo(() => {
    const activeHabitSetId = habitSets.find((s) => s.isActive)?.id;
    if (selectedSetId === 'all' || !selectedSetId) {
      return activeHabits.map((h) => {
        const setIds = getHabitSetIds(h);
        const preferredSetId =
          activeHabitSetId && setIds.includes(activeHabitSetId) ? activeHabitSetId : setIds[0];
        return resolveHabitForRoutine(h, preferredSetId);
      });
    }
    const defaultSetId = habitSets[0]?.id;
    return activeHabits
      .filter((h) => {
        const setIds = getHabitSetIds(h);
        if (setIds.length > 0) {
          return setIds.includes(selectedSetId);
        }
        return selectedSetId === defaultSetId;
      })
      .map((h) => resolveHabitForRoutine(h, selectedSetId));
  }, [activeHabits, selectedSetId, habitSets]);

  // Precompute all habit metrics once per filteredHabits change (Inactive routines do not count as due Today)
  const metricsMap = useMemo(() => {
    const activeSetIds = new Set(habitSets.filter((s) => s.isActive).map((s) => s.id));
    const defaultSetIsActive = habitSets.length === 0 ? true : Boolean(habitSets[0]?.isActive);

    const map = new Map<string, HabitComputedMetrics>();
    for (const habit of filteredHabits) {
      const baseMetrics = computeHabitMetrics(habit);
      const setIds = getHabitSetIds(habit);
      const isHabitActive =
        habitSets.length === 0
          ? true
          : setIds.length === 0
          ? defaultSetIsActive
          : setIds.some((id) => activeSetIds.has(id));

      map.set(habit.id, isHabitActive ? baseMetrics : { ...baseMetrics, isDueToday: false });
    }
    return map;
  }, [filteredHabits, habitSets]);

  const deferredSearchQuery = useDeferredValue(searchQuery);

  const pickerHabitOptions = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    return filteredHabits.filter((h) => {
      if (selectedHabitId) return true;
      return normalized === '' || h.title.toLowerCase().includes(normalized);
    });
  }, [filteredHabits, searchQuery, selectedHabitId]);

  const habitsToDisplay = useMemo(() => {
    const normalized = deferredSearchQuery.trim().toLowerCase();
    const list = filteredHabits.filter((h) => {
      if (selectedHabitId) {
        return h.id === selectedHabitId;
      }
      const matchesSearch = normalized === '' || h.title.toLowerCase().includes(normalized);
      if (!matchesSearch) return false;

      if (tierFilter === 'all') return true;
      const m = metricsMap.get(h.id);
      if (!m) return true;
      if (tierFilter === 'master') return m.consistency >= 80;
      return m.consistency < 50;
    });

    if (sortBy === 'schedule') return list;

    return [...list].sort((a, b) => {
      const ma = metricsMap.get(a.id);
      const mb = metricsMap.get(b.id);
      if (!ma || !mb) return 0;

      if (sortBy === 'consistency_desc') {
        if (mb.consistency !== ma.consistency) return mb.consistency - ma.consistency;
        return mb.streak - ma.streak;
      }
      if (sortBy === 'consistency_asc') {
        if (ma.consistency !== mb.consistency) return ma.consistency - mb.consistency;
        return ma.streak - mb.streak;
      }
      if (sortBy === 'streak_desc') {
        if (mb.streak !== ma.streak) return mb.streak - ma.streak;
        return mb.consistency - ma.consistency;
      }
      if (sortBy === 'best_streak_desc') {
        if (mb.bestStreak !== ma.bestStreak) return mb.bestStreak - ma.bestStreak;
        return mb.consistency - ma.consistency;
      }
      return 0;
    });
  }, [filteredHabits, deferredSearchQuery, tierFilter, sortBy, metricsMap]);

  const tierCounts = useMemo(() => {
    let master = 0;
    let focus = 0;
    for (const h of filteredHabits) {
      const m = metricsMap.get(h.id);
      if (!m) continue;
      if (m.consistency >= 80) master++;
      else if (m.consistency < 50) focus++;
    }
    return { master, focus };
  }, [filteredHabits, metricsMap]);

  // Habit Banner KPIs
  const habitBannerStats = useMemo(() => {
    let totalCompletions = 0;
    let totalConsistency = 0;
    let topCurrentStreak = 0;
    let dueToday = 0;
    let doneTodayScore = 0;

    for (const habit of filteredHabits) {
      const m = metricsMap.get(habit.id);
      if (!m) continue;
      totalCompletions += m.totalCompletions;
      totalConsistency += m.consistency;
      if (m.streak > topCurrentStreak) topCurrentStreak = m.streak;
      if (m.isDueToday) {
        dueToday++;
        doneTodayScore += m.todayRatio;
      }
    }

    return {
      totalCompletions: Number(totalCompletions.toFixed(1)),
      avgConsistency:
        filteredHabits.length > 0 ? Math.round(totalConsistency / filteredHabits.length) : 0,
      topCurrentStreak,
      dueToday,
      doneTodayScore: Number(doneTodayScore.toFixed(1)),
    };
  }, [filteredHabits, metricsMap]);

  // Period-filtered tasks for Tasks Mode (also excludes tasks orphaned from deleted periods)
  const validTaskPresetIds = useMemo(() => new Set(taskPresets.map((p) => p.id)), [taskPresets]);

  const filteredTasksForAnalytics = useMemo(() => {
    const activeTasks =
      taskPresets.length === 0
        ? tasks
        : tasks.filter((t) => !t.setId || validTaskPresetIds.has(t.setId));

    if (selectedTaskPresetId === 'all' || !selectedTaskPresetId) return activeTasks;
    const defaultPresetId = taskPresets.find((p) => p.isActive)?.id || taskPresets[0]?.id;
    return activeTasks.filter((t) => {
      if (t.setId) return t.setId === selectedTaskPresetId;
      return selectedTaskPresetId === defaultPresetId;
    });
  }, [tasks, selectedTaskPresetId, taskPresets, validTaskPresetIds]);

  const taskBannerSummary = useMemo(
    () => computeTaskAnalytics(filteredTasksForAnalytics, categories).summary,
    [filteredTasksForAnalytics, categories]
  );

  const handleSpotlightSelectHabit = useCallback(
    (habitId: string) => {
      const matched = filteredHabits.find((h) => h.id === habitId);
      setTierFilter('all');
      if (matched) {
        let shouldScroll = false;
        setSelectedHabitId((prev) => {
          const next = prev === matched.id ? null : matched.id;
          setSearchQuery(next ? matched.title : '');
          shouldScroll = Boolean(next);
          return next;
        });
        requestAnimationFrame(() => {
          if (shouldScroll && habitCardsContainerRef.current) {
            habitCardsContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      }
    },
    [filteredHabits]
  );

  const habitSetById = useMemo(() => {
    const map = new Map<string, HabitSet>();
    for (const set of habitSets) {
      map.set(set.id, set);
    }
    return map;
  }, [habitSets]);

  const getHabitRoutineLabel = useCallback(
    (habit: DailyHabit): string => {
      const ids = getHabitSetIds(habit);
      if (ids.length === 0) return habitSets[0]?.name || '';
      return ids
        .map((id) => habitSetById.get(id)?.name)
        .filter((name): name is string => Boolean(name))
        .join(', ');
    },
    [habitSetById, habitSets]
  );

  const visibleExpandedHeatmapCount = useMemo(
    () => habitsToDisplay.filter((h) => expandedHeatmapIds.has(h.id)).length,
    [habitsToDisplay, expandedHeatmapIds]
  );

  const handleCollapseAllHeatmaps = useCallback(() => {
    const snapshot = captureFlipSnapshot(habitCardsContainerRef.current);
    if (snapshot) {
      pendingFlipRef.current = { snapshot, priorityId: null };
    }
    setExpandedHeatmapIds(new Set());
    playActionSound();
  }, []);

  const isAllRoutinesSelected = selectedSetId === 'all';

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">{t.common.pleaseSignIn}</h2>
          <p className="text-gray-600">{pick('Sign in to view your analytics.', 'กรุณาเข้าสู่ระบบเพื่อดูสถิติของคุณ')}</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-3xl lg:max-w-6xl xl:max-w-7xl mx-auto px-3 sm:px-6 pt-3 md:pt-4 pb-6 md:pb-12 space-y-4">
        <div className="h-32 rounded-3xl skeleton-shimmer border border-purple-200/60" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 h-48 rounded-2xl skeleton-shimmer border border-purple-100/80" />
          <div className="lg:col-span-4 h-48 rounded-2xl skeleton-shimmer border border-purple-100/80" />
          <div className="lg:col-span-3 h-48 rounded-2xl skeleton-shimmer border border-purple-100/80" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-56 rounded-2xl skeleton-shimmer border border-purple-100/80" />
          <div className="h-56 rounded-2xl skeleton-shimmer border border-purple-100/80" />
        </div>
      </div>
    );
  }

  if (error && habits.length === 0 && tasks.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 md:pt-6 pb-8 md:pb-12">
        <div className="glass-card p-8 md:p-12 text-center">
          <div className="flex justify-center mb-4">
            <TrendingUp className="h-12 w-12 text-rose-400" />
          </div>
          <h3 className="text-xl font-semibold text-gray-800 mb-2">{pick('Analytics unavailable', 'โหลดสถิติไม่สำเร็จ')}</h3>
          <p className="text-gray-600 mb-5">{error}</p>
          <button
            type="button"
            onClick={() => loadAnalytics(true)}
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-gradient-to-r from-purple-600 to-pink-500 text-white font-semibold hover:from-purple-700 hover:to-pink-600 transition"
          >
            {t.common.retry}
          </button>
        </div>
      </div>
    );
  }

  const currentSortLabel =
    sortOptions.find((opt) => opt.value === sortBy)?.label || t.analytics.sortSchedule;
  const activeMobileFilterCount =
    (sortBy !== 'schedule' ? 1 : 0) + (tierFilter !== 'all' ? 1 : 0);

  return (
    <div className="max-w-3xl lg:max-w-6xl xl:max-w-7xl mx-auto px-3 sm:px-6 pt-3.5 sm:pt-4 md:pt-2 pb-6 md:pb-12">
      {/* Hero Dashboard Overview Banner */}
      <div className="hero-banner-compact glass-card p-4 sm:p-5 mb-4 sm:mb-5 bg-gradient-to-br from-[#3b0764] via-[#581c87] to-[#701a75] text-white rounded-3xl border border-pink-400/30 shadow-xl shadow-fuchsia-950/40 relative overflow-hidden">
        <div className="absolute -right-12 -bottom-12 w-48 h-48 bg-pink-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-12 -top-12 w-48 h-48 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col gap-3.5">
          {/* Top Row: Title + Dual-Mode Segmented Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center justify-between sm:justify-start gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 border border-white/25 backdrop-blur-md shadow-2xs shrink-0">
                  <TrendingUp className="w-5 h-5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <h1 className="hero-banner-title text-lg sm:text-2xl font-black text-white tracking-tight truncate">
                    {t.analytics.title}
                  </h1>
                </div>
              </div>

              <button
                type="button"
                onClick={() => loadAnalytics(false)}
                disabled={isSyncing}
                title={pick('Refresh analytics', 'รีเฟรชข้อมูลสถิติ')}
                aria-label={pick('Refresh analytics', 'รีเฟรชข้อมูลสถิติ')}
                className="h-8 w-8 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-purple-200 hover:text-white transition shrink-0 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Dual-Mode Segmented Capsule with Sliding Pill */}
            <div
              role="tablist"
              aria-label="Analytics Mode"
              className="relative grid grid-cols-2 p-1 rounded-2xl bg-black/25 border border-white/15 backdrop-blur-md w-full sm:w-auto sm:min-w-[260px]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl bg-gradient-to-r from-purple-500 via-fuchsia-500 to-pink-500 shadow-md shadow-pink-500/30 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                style={{
                  width: 'calc((100% - 8px) / 2)',
                  transform: `translate3d(${activeMode === 'tasks' ? '100%' : '0%'}, 0, 0)`,
                }}
              />
              <button
                type="button"
                role="tab"
                data-sound="switch"
                aria-selected={activeMode === 'habits'}
                onClick={() => setActiveMode('habits')}
                className={`relative z-10 flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors ${activeMode === 'habits'
                  ? 'text-white'
                  : 'text-purple-200 hover:text-white hover:bg-white/10'
                  }`}
              >
                <Activity className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>{t.analytics.modeHabits}</span>
                <span className="ml-0.5 px-1.5 py-0.5 rounded-md bg-black/20 text-[10px] font-bold leading-none">
                  {filteredHabits.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                data-sound="switch"
                aria-selected={activeMode === 'tasks'}
                onClick={() => setActiveMode('tasks')}
                className={`relative z-10 flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors ${activeMode === 'tasks'
                  ? 'text-white'
                  : 'text-purple-200 hover:text-white hover:bg-white/10'
                  }`}
              >
                <ListChecks className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>{t.analytics.modeTasks}</span>
                <span className="ml-0.5 px-1.5 py-0.5 rounded-md bg-black/20 text-[10px] font-bold leading-none">
                  {taskBannerSummary.totalTasks}
                </span>
              </button>
            </div>
          </div>

          {/* Dynamic KPI Summary Strip */}
          {activeMode === 'habits' ? (
            <div className="hero-banner-stats grid grid-cols-4 gap-1.5 sm:gap-2.5 bg-white/10 backdrop-blur-md p-2 sm:p-2.5 rounded-2xl border border-white/15 text-center">
              <div className="px-1 sm:px-2 py-0.5 min-w-0">
                <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                  {t.analytics.today}
                </div>
                <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-white truncate">
                  {habitBannerStats.dueToday === 0
                    ? t.analytics.rest
                    : `${habitBannerStats.doneTodayScore}/${habitBannerStats.dueToday}`}
                </div>
              </div>

              <div className="px-1 sm:px-2 py-0.5 border-l border-white/15 min-w-0">
                <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                  {t.analytics.avgRate}
                </div>
                <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-pink-300">
                  {habitBannerStats.avgConsistency}%
                </div>
              </div>

              <div className="px-1 sm:px-2 py-0.5 border-l border-white/15 min-w-0">
                <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                  {t.analytics.topStreak}
                </div>
                <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-amber-300">
                  <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
                  <span className="whitespace-nowrap">
                    {lang === 'th' ? `${habitBannerStats.topCurrentStreak} วัน` : `${habitBannerStats.topCurrentStreak}d`}
                  </span>
                </div>
              </div>

              <div className="px-1 sm:px-2 py-0.5 border-l border-white/15 min-w-0">
                <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                  {t.analytics.completions}
                </div>
                <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-300 shrink-0 hidden sm:inline" />
                  <span>{habitBannerStats.totalCompletions}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="hero-banner-stats grid grid-cols-4 gap-1.5 sm:gap-2.5 bg-white/10 backdrop-blur-md p-2 sm:p-2.5 rounded-2xl border border-white/15 text-center">
              <div className="px-1 sm:px-2 py-0.5 min-w-0">
                <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                  {t.analytics.doneRate}
                </div>
                <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-pink-300">
                  {taskBannerSummary.completionRate}%
                </div>
              </div>

              <div className="px-1 sm:px-2 py-0.5 border-l border-white/15 min-w-0">
                <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                  {t.analytics.pending}
                </div>
                <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-white">
                  {taskBannerSummary.pendingTasks}
                </div>
              </div>

              <div className="px-1 sm:px-2 py-0.5 border-l border-white/15 min-w-0">
                <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                  {t.analytics.completed}
                </div>
                <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-300 shrink-0 hidden sm:inline" />
                  <span>{taskBannerSummary.completedTasks}</span>
                </div>
              </div>

              <div className="px-1 sm:px-2 py-0.5 border-l border-white/15 min-w-0">
                <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                  {t.analytics.overdue}
                </div>
                <div
                  className={`hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black ${taskBannerSummary.overdueCount > 0 ? 'text-rose-300' : 'text-amber-300'
                    }`}
                >
                  {taskBannerSummary.overdueCount > 0 && (
                    <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-300 shrink-0 hidden sm:inline" />
                  )}
                  <span>{taskBannerSummary.overdueCount}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs sm:text-sm">
          {error}
        </div>
      )}

      {/* TAB 1: HABITS ANALYTICS */}
      {activeMode === 'habits' ? (
        activeHabits.length === 0 && orphanedHabits.length === 0 ? (
          <div className="glass-card p-8 md:p-12 text-center rounded-2xl border border-purple-200/75 bg-white/95">
            <div className="flex justify-center mb-3">
              <Activity className="h-11 w-11 text-purple-400" />
            </div>
            <h3 className="text-lg font-bold text-gray-800 mb-1.5">{t.analytics.noHabitsYet}</h3>
            <p className="text-sm text-gray-600">
              {t.analytics.noHabitsYetDesc}
            </p>
          </div>
        ) : (
          <>
            {/* Orphaned Habits Cleanup Notice (only shown if leftover records exist from deleted routines) */}
            {orphanedHabits.length > 0 && (
              <div className="mb-4 px-3.5 py-2.5 rounded-2xl bg-amber-50/95 border border-amber-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
                <div className="flex items-start sm:items-center gap-2 text-xs text-amber-900 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                  <p className="font-medium leading-relaxed">
                    {pick('Hidden ', 'ซ่อนกิจวัตรตกค้างจาก Routine ที่ลบไปแล้ว ')}
                    <strong>{orphanedHabits.length}</strong>{' '}
                    {pick(`leftover habit${orphanedHabits.length > 1 ? 's' : ''} from deleted routines (`, 'รายการ (')}
                    <span className="font-bold">
                      {orphanedHabits
                        .slice(0, 3)
                        .map((h) => h.title)
                        .join(', ')}
                      {orphanedHabits.length > 3 ? ` +${orphanedHabits.length - 3}` : ''}
                    </span>
                    {pick('). They are excluded from your stats.', ') โดยไม่ได้นับรวมในสถิติ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCleanupConfirmOpen(true)}
                  disabled={isCleaningOrphans}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-2xs transition disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{pick('Clean up', 'ล้างข้อมูล')}</span>
                </button>
              </div>
            )}

            {/* Streamlined Glass Toolbar (Desktop: 1 single row | Mobile: 2 slim rows + Filter drawer) */}
            <div className="glass-card p-2 sm:p-2.5 mb-4 sm:mb-5 rounded-2xl border border-purple-200/70 bg-white/95 flex flex-col gap-2 relative z-20">
              <div className="flex flex-col lg:flex-row lg:items-center gap-2">
                {/* Row 1 on mobile: Routine + Mobile Filter Toggle */}
                <div className="flex items-center gap-1.5 sm:gap-2 lg:shrink-0">
                  <RoutineSelectorDropdown
                    habitSets={sortedHabitSets}
                    selectedSetId={selectedSetId}
                    onSelect={(id) => {
                      setSelectedSetId(id);
                      setSelectedHabitId(null);
                      setSearchQuery('');
                    }}
                    includeAllOption={habitSets.length > 1}
                    allOptionLabel={t.habits.allRoutines}
                    headerLabel={t.habits.selectRoutine}
                    className="flex-1 lg:w-44 lg:flex-initial"
                  />

                  {/* Mobile Filter/Sort Drawer Toggle */}
                  <button
                    type="button"
                    data-sound="switch"
                    onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
                    aria-expanded={isMobileFiltersOpen}
                    className={`lg:hidden h-9 px-2.5 sm:px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors shrink-0 ${isMobileFiltersOpen || activeMobileFilterCount > 0
                      ? 'bg-purple-600 text-white shadow-2xs'
                      : 'bg-purple-50/80 text-purple-700 hover:bg-purple-100'
                      }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>{t.common.filter}</span>
                    {activeMobileFilterCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-white/25 text-[10px] leading-none font-black">
                        {activeMobileFilterCount}
                      </span>
                    )}
                  </button>

                  {/* Desktop Sort Dropdown */}
                  <div className="hidden lg:block relative analytics-sort-dropdown w-44 shrink-0">
                    <button
                      type="button"
                      data-sound="switch"
                      aria-expanded={isSortOpen}
                      onClick={() => setIsSortOpen((prev) => !prev)}
                      className={`flex h-9 w-full items-center justify-between rounded-xl px-3 text-xs sm:text-sm font-semibold transition-colors focus:outline-none ${sortBy !== 'schedule'
                        ? 'bg-purple-100/90 text-purple-900'
                        : 'bg-purple-50/80 hover:bg-purple-100/80 text-slate-700'
                        }`}
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <ArrowUpDown className="h-3.5 w-3.5 text-purple-600 shrink-0" />
                        <span className="truncate font-bold">{currentSortLabel}</span>
                      </div>
                      <ChevronDown
                        className={`ml-1.5 h-3.5 w-3.5 text-purple-500 shrink-0 transition-transform duration-200 ${isSortOpen ? 'rotate-180' : ''
                          }`}
                      />
                    </button>

                    {isSortOpen && (
                      <div className="modal-enter absolute left-0 top-full z-[120] mt-1.5 w-56 rounded-2xl border border-purple-200 bg-white py-1.5 shadow-[0_16px_36px_rgba(88,28,135,0.22)]">
                        <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {t.analytics.sortHabitsBy}
                        </div>
                        {sortOptions.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            data-sound="switch"
                            onClick={() => {
                              setSortBy(opt.value);
                              setIsSortOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 text-xs font-semibold transition flex items-center justify-between hover:bg-purple-50 ${sortBy === opt.value
                              ? 'bg-purple-50 text-purple-900 font-bold'
                              : 'text-slate-700'
                              }`}
                          >
                            <span>{opt.label}</span>
                            {sortBy === opt.value && (
                              <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Desktop Borderless Tier Filter Pills */}
                <div className="hidden lg:flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    data-sound="switch"
                    onClick={() => {
                      setTierFilter('all');
                      setSelectedHabitId(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${tierFilter === 'all' && !selectedHabitId
                      ? 'bg-purple-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-purple-50 hover:text-purple-900'
                      }`}
                  >
                    {t.common.all} ({filteredHabits.length})
                  </button>
                  <button
                    type="button"
                    data-sound="switch"
                    onClick={() => {
                      setTierFilter(tierFilter === 'master' ? 'all' : 'master');
                      setSelectedHabitId(null);
                      setSearchQuery('');
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap inline-flex items-center gap-1 ${tierFilter === 'master' && !selectedHabitId
                      ? 'bg-gradient-to-r from-amber-500 to-pink-500 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-amber-50 hover:text-amber-800'
                      }`}
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>80%+</span>
                    <span className={`text-[10.5px] ${tierFilter === 'master' && !selectedHabitId ? 'text-white/85' : 'text-slate-400'}`}>
                      ({tierCounts.master})
                    </span>
                  </button>
                  <button
                    type="button"
                    data-sound="switch"
                    onClick={() => {
                      setTierFilter(tierFilter === 'focus' ? 'all' : 'focus');
                      setSelectedHabitId(null);
                      setSearchQuery('');
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap inline-flex items-center gap-1 ${tierFilter === 'focus' && !selectedHabitId
                      ? 'bg-rose-500 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-rose-50 hover:text-rose-700'
                      }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>&lt;50%</span>
                    <span className={`text-[10.5px] ${tierFilter === 'focus' && !selectedHabitId ? 'text-white/85' : 'text-slate-400'}`}>
                      ({tierCounts.focus})
                    </span>
                  </button>
                </div>

                {/* Unified Search + Habit Picker Combobox */}
                <div className="relative flex-1 min-w-0 analytics-habit-combobox">
                  <input
                    aria-label="Search or pick a habit"
                    placeholder={t.analytics.searchOrPickHabit}
                    value={searchQuery}
                    onFocus={() => setIsHabitPickerOpen(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSelectedHabitId(null);
                      setIsHabitPickerOpen(true);
                    }}
                    className={`w-full h-9 pr-14 rounded-xl text-xs sm:text-sm placeholder:text-slate-400 focus:outline-none transition-all border ${selectedHabitId
                      ? 'bg-purple-50/70 border-purple-300 text-purple-900 font-bold'
                      : 'bg-slate-100/80 hover:bg-slate-100 focus:bg-white border-transparent focus:border-purple-300 text-slate-800'
                      }`}
                    style={{ paddingLeft: '2.1rem' }}
                  />
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-purple-500 pointer-events-none" />

                  <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                    {(searchQuery || selectedHabitId || tierFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedHabitId(null);
                          setSearchQuery('');
                          setTierFilter('all');
                        }}
                        className="text-slate-400 hover:text-purple-600 p-1 rounded-lg transition"
                        title="Clear filters"
                        aria-label="Clear filters"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      data-sound="switch"
                      onClick={() => setIsHabitPickerOpen((prev) => !prev)}
                      className="text-purple-500 hover:text-purple-700 hover:bg-purple-100/70 p-1 rounded-lg transition"
                      title="Browse all habits"
                      aria-label="Browse all habits"
                      aria-expanded={isHabitPickerOpen}
                    >
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${isHabitPickerOpen ? 'rotate-180' : ''
                          }`}
                      />
                    </button>
                  </div>

                  {isHabitPickerOpen && (
                    <div className="modal-enter absolute right-0 left-0 top-full z-[120] mt-1.5 rounded-2xl border border-purple-200 bg-white py-1.5 shadow-[0_16px_36px_rgba(88,28,135,0.22)] max-h-64 overflow-y-auto">
                      <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                        <span>{t.analytics.jumpToHabit}</span>
                        <span>{filteredHabits.length} {t.analytics.total}</span>
                      </div>

                      <button
                        type="button"
                        data-sound="switch"
                        onClick={() => {
                          setSelectedHabitId(null);
                          setSearchQuery('');
                          setIsHabitPickerOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs font-semibold transition flex items-center justify-between hover:bg-purple-50 ${!selectedHabitId && !searchQuery
                          ? 'bg-purple-50 text-purple-900 font-bold'
                          : 'text-slate-700'
                          }`}
                      >
                        <span>{t.analytics.showAllHabits}</span>
                        {!selectedHabitId && !searchQuery && (
                          <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                        )}
                      </button>

                      {pickerHabitOptions.length > 0 ? (
                        pickerHabitOptions.map((h) => {
                          const m = metricsMap.get(h.id);
                          const isPicked = selectedHabitId === h.id;
                          const routineText = isAllRoutinesSelected ? getHabitRoutineLabel(h) : '';
                          return (
                            <button
                              key={h.id}
                              type="button"
                              data-sound="switch"
                              onClick={() => {
                                setSelectedHabitId(h.id);
                                setSearchQuery(h.title);
                                setTierFilter('all');
                                setIsHabitPickerOpen(false);
                              }}
                              className={`w-full text-left px-3 py-2 text-xs transition flex items-center justify-between gap-2 hover:bg-purple-50 ${isPicked
                                ? 'bg-purple-50 text-purple-900 font-bold'
                                : 'text-slate-700 font-medium'
                                }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: getHabitColorHex(h, activeHabits) }}
                                />
                                <div className="min-w-0">
                                  <div className="truncate leading-tight">{h.title}</div>
                                  {routineText && (
                                    <div className="text-[10px] text-slate-400 font-semibold truncate leading-tight mt-0.5">
                                      {routineText}
                                    </div>
                                  )}
                                </div>
                              </div>
                              {m && (
                                <div className="flex items-center gap-1.5 shrink-0 text-[10.5px] font-bold">
                                  <span className="text-purple-700">{m.consistency}%</span>
                                  <span className="text-orange-500 inline-flex items-center gap-0.5 whitespace-nowrap">
                                    <Flame className="w-2.5 h-2.5" />
                                    {lang === 'th' ? `${m.streak} วัน` : `${m.streak}d`}
                                  </span>
                                </div>
                              )}
                            </button>
                          );
                        })
                      ) : (
                        <div className="px-3 py-3 text-xs text-slate-400 text-center font-medium">
                          {t.analytics.noMatchingHabits}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Mobile Smooth Collapsible Sort & Tier Filter Drawer (Direct 1-tap pills — no nested dropdown clipping) */}
              <SmoothCollapse isOpen={isMobileFiltersOpen} className="lg:hidden">
                <div className="pt-2.5 border-t border-purple-100/80 space-y-2.5">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 px-0.5 flex items-center gap-1">
                      <ArrowUpDown className="w-3 h-3 text-purple-500" />
                      <span>{t.analytics.sortHabitsBy}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {sortOptions.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          data-sound="switch"
                          onClick={() => setSortBy(opt.value)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition border ${sortBy === opt.value
                            ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                            : 'bg-purple-50/75 text-slate-700 border-purple-100 hover:bg-purple-100/70'
                            }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 px-0.5">
                      {pick('Consistency Tier', 'ระดับความสม่ำเสมอ')}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        data-sound="switch"
                        onClick={() => {
                          setTierFilter('all');
                          setSelectedHabitId(null);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap border ${tierFilter === 'all' && !selectedHabitId
                          ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                          : 'bg-purple-50/60 text-slate-600 border-purple-100 hover:bg-purple-100/70'
                          }`}
                      >
                        {t.common.all} ({filteredHabits.length})
                      </button>
                      <button
                        type="button"
                        data-sound="switch"
                        onClick={() => {
                          setTierFilter(tierFilter === 'master' ? 'all' : 'master');
                          setSelectedHabitId(null);
                          setSearchQuery('');
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap inline-flex items-center gap-1 border ${tierFilter === 'master' && !selectedHabitId
                          ? 'bg-gradient-to-r from-amber-500 to-pink-500 text-white border-transparent shadow-2xs'
                          : 'bg-amber-50/70 text-amber-800 border-amber-200/70 hover:bg-amber-100/70'
                          }`}
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>Master 80%+ ({tierCounts.master})</span>
                      </button>
                      <button
                        type="button"
                        data-sound="switch"
                        onClick={() => {
                          setTierFilter(tierFilter === 'focus' ? 'all' : 'focus');
                          setSelectedHabitId(null);
                          setSearchQuery('');
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap inline-flex items-center gap-1 border ${tierFilter === 'focus' && !selectedHabitId
                          ? 'bg-rose-500 text-white border-rose-500 shadow-2xs'
                          : 'bg-rose-50/70 text-rose-700 border-rose-200/70 hover:bg-rose-100/70'
                          }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>&lt;50% ({tierCounts.focus})</span>
                      </button>
                    </div>
                  </div>
                </div>
              </SmoothCollapse>
            </div>

            {/* Executive Overview Bento Grid */}
            <HabitsOverviewBento
              habits={filteredHabits}
              allHabits={activeHabits}
              habitSets={habitSets}
              showRoutineLabel={isAllRoutinesSelected}
              metricsMap={metricsMap}
              selectedHabitId={selectedHabitId}
              onSelectHabit={handleSpotlightSelectHabit}
            />

            {/* Active Focus / Filter Indicator Strip */}
            {(selectedHabitId || tierFilter !== 'all') && (
              <div className="mb-3.5 px-3 py-2 rounded-xl bg-purple-50/90 border border-purple-200/80 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0 font-bold text-purple-900">
                  <Sparkles className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                  <span className="truncate">
                    {selectedHabitId
                      ? pick(
                          `Focused on: ${habitsToDisplay[0]?.title || ''}`,
                          `กำลังโฟกัส: ${habitsToDisplay[0]?.title || ''}`
                        )
                      : tierFilter === 'master'
                      ? pick(
                          `Showing Master 80%+ (${habitsToDisplay.length} of ${filteredHabits.length})`,
                          `กำลังแสดง Master 80%+ (${habitsToDisplay.length} จาก ${filteredHabits.length} กิจวัตร)`
                        )
                      : pick(
                          `Showing Needs Focus <50% (${habitsToDisplay.length} of ${filteredHabits.length})`,
                          `กำลังแสดง ควรโฟกัสเพิ่ม <50% (${habitsToDisplay.length} จาก ${filteredHabits.length} กิจวัตร)`
                        )}
                  </span>
                </div>
                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => {
                    setSelectedHabitId(null);
                    setSearchQuery('');
                    setTierFilter('all');
                  }}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-purple-100 text-purple-700 border border-purple-200 font-bold text-[11px] transition"
                >
                  <X className="w-3 h-3" />
                  <span>{t.analytics.showAllHabits}</span>
                </button>
              </div>
            )}

            {/* Independent 2-Column Masonry Stack on Desktop with Zero-Hole Full-Width Heatmap Expansion */}
            {habitsToDisplay.length > 0 ? (
              isDesktopTwoCol && habitsToDisplay.length > 1 ? (
                (() => {
                  type CardSection =
                    | { type: 'full'; habit: DailyHabit }
                    | { type: 'masonry'; items: DailyHabit[]; key: string };

                  const sections: CardSection[] = [];
                  let pending: DailyHabit[] = [];

                  for (const habit of habitsToDisplay) {
                    if (expandedHeatmapIds.has(habit.id)) {
                      let carriedOrphan: DailyHabit | null = null;
                      if (pending.length % 2 === 1) {
                        carriedOrphan = pending.pop() || null;
                      }
                      if (pending.length > 0) {
                        sections.push({
                          type: 'masonry',
                          items: pending,
                          key: `masonry-${pending[0].id}`,
                        });
                      }
                      sections.push({ type: 'full', habit });
                      pending = carriedOrphan ? [carriedOrphan] : [];
                    } else {
                      pending.push(habit);
                    }
                  }

                  if (pending.length > 0) {
                    sections.push({
                      type: 'masonry',
                      items: pending,
                      key: `masonry-${pending[0].id}`,
                    });
                  }

                  const renderCard = (habit: DailyHabit) => (
                    <HabitAnalyticsCard
                      key={habit.id}
                      habit={habit}
                      habits={activeHabits}
                      habitSets={habitSets}
                      metrics={metricsMap.get(habit.id)}
                      showRoutineBadge={isAllRoutinesSelected}
                      isFullHeatmapOpen={expandedHeatmapIds.has(habit.id)}
                      onToggleFullHeatmap={handleToggleFullHeatmap}
                      onRequestReset={setResetTargetHabit}
                      isResetting={isResetting}
                      onEditHistoryDate={handleEditHistoryDate}
                    />
                  );

                  return (
                    <div ref={habitCardsContainerRef} className="flex flex-col gap-4">
                      {sections.map((section) =>
                        section.type === 'full' ? (
                          <div key={`full-${section.habit.id}`} className="w-full">
                            {renderCard(section.habit)}
                          </div>
                        ) : (
                          <div key={section.key} className="grid grid-cols-2 gap-4 items-start">
                            <div className="flex flex-col gap-4 min-w-0">
                              {section.items
                                .filter((_, idx) => idx % 2 === 0)
                                .map((habit) => renderCard(habit))}
                            </div>
                            <div className="flex flex-col gap-4 min-w-0">
                              {section.items
                                .filter((_, idx) => idx % 2 === 1)
                                .map((habit) => renderCard(habit))}
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  );
                })()
              ) : (
                <div ref={habitCardsContainerRef} className="flex flex-col gap-3.5 sm:gap-4 list-stagger">
                  {habitsToDisplay.map((habit) => (
                    <HabitAnalyticsCard
                      key={habit.id}
                      habit={habit}
                      habits={activeHabits}
                      habitSets={habitSets}
                      metrics={metricsMap.get(habit.id)}
                      showRoutineBadge={isAllRoutinesSelected}
                      forceFullSpan={habitsToDisplay.length === 1}
                      isFullHeatmapOpen={expandedHeatmapIds.has(habit.id)}
                      onToggleFullHeatmap={handleToggleFullHeatmap}
                      onRequestReset={setResetTargetHabit}
                      isResetting={isResetting}
                      onEditHistoryDate={handleEditHistoryDate}
                    />
                  ))}
                </div>
              )
            ) : (
              <div className="glass-card p-8 text-center text-gray-500 rounded-2xl border border-purple-100 bg-white/95">
                <Search className="w-8 h-8 text-purple-300 mx-auto mb-2" />
                <p className="font-bold text-sm text-gray-700">
                  {t.analytics.noMatchingHabits}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedHabitId(null);
                    setSearchQuery('');
                    setTierFilter('all');
                  }}
                  className="mt-3 px-3.5 py-1.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-800 text-xs font-bold transition"
                >
                  {t.common.resetFilters}
                </button>
              </div>
            )}
          </>
        )
      ) : (
        /* TAB 2: TASKS ANALYTICS */
        <TasksAnalyticsView
          tasks={filteredTasksForAnalytics}
          categories={categories}
          presets={taskPresets}
          selectedPresetId={selectedTaskPresetId || 'all'}
          onSelectPreset={setSelectedTaskPresetId}
        />
      )}

      {/* Contextual Floating Collapse All Heatmaps Pill (Portaled to body so fixed stays truly pinned to viewport) */}
      {activeMode === 'habits' &&
        visibleExpandedHeatmapCount >= 2 &&
        createPortal(
          <button
            type="button"
            data-sound="switch"
            onClick={handleCollapseAllHeatmaps}
            className="modal-enter fixed right-4 bottom-24 lg:bottom-6 lg:right-6 z-[9980] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1e0b45]/95 hover:bg-purple-800 text-white text-xs font-bold shadow-[0_10px_28px_rgba(30,11,69,0.45)] border border-purple-400/35 backdrop-blur-md transition-all hover:-translate-y-0.5 active:scale-95"
            title="Collapse all expanded heatmaps"
          >
            <Minimize2 className="w-3.5 h-3.5 text-pink-300 shrink-0" />
            <span>{t.analytics.collapseHeatmaps}</span>
            <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-[10.5px] font-black leading-none">
              {visibleExpandedHeatmapCount}
            </span>
          </button>,
          document.body
        )}

      <EditHabitHistoryModal
        isOpen={editingHistory !== null}
        onClose={() => setEditingHistory(null)}
        habit={editingHistory?.habit || null}
        dateString={editingHistory?.dateString || null}
        onSave={handleSaveHistoryStatus}
      />

      <ConfirmDialog
        isOpen={Boolean(resetTargetHabit)}
        title={t.analytics.resetDataTitle}
        description={
          <>
            {pick('Are you sure you want to reset all tracking data for "', 'ต้องการรีเซ็ตประวัติทั้งหมดของ "')}
            <strong>{resetTargetHabit?.title}</strong>
            {pick('"?', '" ใช่ไหม?')}
            <br />
            <br />
            {t.analytics.resetDataWarn}
          </>
        }
        confirmLabel={t.common.reset}
        loadingLabel={pick('Resetting...', 'กำลังรีเซ็ต...')}
        isLoading={isResetting}
        tone="danger"
        icon={<RefreshCw className="h-6 w-6 text-rose-600" />}
        onCancel={() => setResetTargetHabit(null)}
        onConfirm={handleResetConfirm}
      />

      <ConfirmDialog
        isOpen={isCleanupConfirmOpen}
        title={pick('Clean Up Leftover Habits?', 'ล้างกิจวัตรตกค้างไหม?')}
        description={
          <>
            {pick('Permanently delete ', 'ลบถาวรทั้งหมด ')}
            <strong>{orphanedHabits.length}</strong>{' '}
            {pick(`habit${orphanedHabits.length > 1 ? 's' : ''} belonging to routines that no longer exist (`, 'กิจวัตรที่ผูกกับ Routine ซึ่งถูกลบไปแล้ว (')}
            <strong>{orphanedHabits.map((h) => h.title).join(', ')}</strong>)?
            <br />
            <br />
            {pick('This removes leftover records from your database and cannot be undone.', 'การลบนี้จะลบข้อมูลตกค้างออกจากฐานข้อมูลอย่างถาวร')}
          </>
        }
        confirmLabel={pick('Clean Up', 'ล้างข้อมูล')}
        loadingLabel={pick('Cleaning...', 'กำลังล้าง...')}
        isLoading={isCleaningOrphans}
        tone="danger"
        icon={<Trash2 className="h-6 w-6 text-rose-600" />}
        onCancel={() => setIsCleanupConfirmOpen(false)}
        onConfirm={handleCleanupOrphans}
      />
    </div>
  );
}
