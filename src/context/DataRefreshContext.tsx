import React, { createContext, useContext, useCallback, useMemo, useRef, ReactNode } from 'react';

interface DataRefreshContextType {
  refreshTasks: () => void;
  refreshHabits: () => void;
  refreshTaskPresets: () => void;
  refreshHabitSets: () => void;
  refreshCategories: () => void;
  refreshAnalytics: () => void;
  setAnalyticsVisible: (visible: boolean) => void;
  registerRefreshTasks: (fn: () => void) => void;
  registerRefreshHabits: (fn: () => void) => void;
  registerRefreshTaskPresets: (fn: () => void) => void;
  registerRefreshHabitSets: (fn: () => void) => void;
  registerRefreshCategories: (fn: () => void) => void;
  registerRefreshAnalytics: (fn: () => void) => void;
}

const DataRefreshContext = createContext<DataRefreshContextType | undefined>(undefined);

export const DataRefreshProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const refreshTasksRef = useRef<(() => void) | null>(null);
  const refreshHabitsRef = useRef<(() => void) | null>(null);
  const refreshTaskPresetsRef = useRef<(() => void) | null>(null);
  const refreshHabitSetsRef = useRef<(() => void) | null>(null);
  const refreshCategoriesRef = useRef<(() => void) | null>(null);
  const refreshAnalyticsRef = useRef<(() => void) | null>(null);
  const analyticsTimerRef = useRef<number | null>(null);
  const analyticsVisibleRef = useRef<boolean>(false);
  const analyticsDirtyRef = useRef<boolean>(false);

  const registerRefreshTasks = useCallback((fn: () => void) => {
    refreshTasksRef.current = fn;
  }, []);

  const registerRefreshHabits = useCallback((fn: () => void) => {
    refreshHabitsRef.current = fn;
  }, []);

  const registerRefreshTaskPresets = useCallback((fn: () => void) => {
    refreshTaskPresetsRef.current = fn;
  }, []);

  const registerRefreshHabitSets = useCallback((fn: () => void) => {
    refreshHabitSetsRef.current = fn;
  }, []);

  const registerRefreshCategories = useCallback((fn: () => void) => {
    refreshCategoriesRef.current = fn;
  }, []);

  const registerRefreshAnalytics = useCallback((fn: () => void) => {
    refreshAnalyticsRef.current = fn;
  }, []);

  const refreshTasks = useCallback(() => {
    refreshTasksRef.current?.();
  }, []);

  const refreshHabits = useCallback(() => {
    refreshHabitsRef.current?.();
  }, []);

  const refreshTaskPresets = useCallback(() => {
    refreshTaskPresetsRef.current?.();
  }, []);

  const refreshHabitSets = useCallback(() => {
    refreshHabitSetsRef.current?.();
  }, []);

  const refreshCategories = useCallback(() => {
    refreshCategoriesRef.current?.();
  }, []);

  /**
   * Smart Dirty-Flag Analytics Refresh:
   * - While the user is on Tasks or Habits, never fire 5 background Firestore queries on every checkbox tap;
   *   simply mark Analytics dirty (0 network, 0 CPU).
   * - When Analytics is currently visible (e.g. Settings backup import), debounce & refresh normally.
   */
  const refreshAnalytics = useCallback(() => {
    if (!analyticsVisibleRef.current || !refreshAnalyticsRef.current) {
      analyticsDirtyRef.current = true;
      return;
    }
    if (analyticsTimerRef.current !== null) {
      window.clearTimeout(analyticsTimerRef.current);
    }
    analyticsTimerRef.current = window.setTimeout(() => {
      analyticsTimerRef.current = null;
      analyticsDirtyRef.current = false;
      refreshAnalyticsRef.current?.();
    }, 450);
  }, []);

  const setAnalyticsVisible = useCallback((visible: boolean) => {
    analyticsVisibleRef.current = visible;
    if (visible && analyticsDirtyRef.current && refreshAnalyticsRef.current) {
      analyticsDirtyRef.current = false;
      if (analyticsTimerRef.current !== null) {
        window.clearTimeout(analyticsTimerRef.current);
        analyticsTimerRef.current = null;
      }
      refreshAnalyticsRef.current();
    }
  }, []);

  const value = useMemo<DataRefreshContextType>(
    () => ({
      refreshTasks,
      refreshHabits,
      refreshTaskPresets,
      refreshHabitSets,
      refreshCategories,
      refreshAnalytics,
      setAnalyticsVisible,
      registerRefreshTasks,
      registerRefreshHabits,
      registerRefreshTaskPresets,
      registerRefreshHabitSets,
      registerRefreshCategories,
      registerRefreshAnalytics,
    }),
    [
      refreshTasks,
      refreshHabits,
      refreshTaskPresets,
      refreshHabitSets,
      refreshCategories,
      refreshAnalytics,
      setAnalyticsVisible,
      registerRefreshTasks,
      registerRefreshHabits,
      registerRefreshTaskPresets,
      registerRefreshHabitSets,
      registerRefreshCategories,
      registerRefreshAnalytics,
    ]
  );

  return (
    <DataRefreshContext.Provider value={value}>
      {children}
    </DataRefreshContext.Provider>
  );
};

export const useDataRefresh = () => {
  const context = useContext(DataRefreshContext);
  if (context === undefined) {
    throw new Error('useDataRefresh must be used within a DataRefreshProvider');
  }
  return context;
};
