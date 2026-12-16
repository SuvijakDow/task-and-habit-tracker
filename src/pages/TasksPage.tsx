import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useDeferredValue } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FolderTree,
  Layers,
  LayoutList,
  ListTodo,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import { Category, Task, TaskPreset, sortByCreationAndOrder } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useLanguage } from '@/context/LanguageContext';
import { formatShortDueDateLocalized } from '@/i18n';
import {
  createTask,
  getUserTasks,
  updateTask,
  deleteTask,
  duplicateTask,
  toggleTaskStar,
} from '@/services/taskService';
import { ensureDefaultCategories, getUserCategories } from '@/services/categoryService';
import {
  createTaskPreset,
  deleteTaskPreset,
  getUserTaskPresets,
  reorderTaskPresets,
  setActiveTaskPreset,
  updateTaskPreset,
} from '@/services/taskPresetService';
import TasksTable from '@/components/tasks/TasksTable';
import { TaskItem } from '@/components/tasks/TaskItem';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import {
  CategoryFilterDropdown,
  QuickFilterCounts,
  TaskQuickFilterPills,
} from '@/components/tasks/TasksFilterBar';
import { TaskDeadlineFocusSidebar } from '@/components/tasks/TaskDeadlineFocusSidebar';
import { TaskCalendarModal } from '@/components/tasks/calendar/TaskCalendarModal';
import { CategoriesModal } from '@/components/modals/CategoriesModal';
import { ManageTaskPresetsModal } from '@/components/modals/ManageTaskPresetsModal';
import { TaskFormModal, TaskFormSubmitData } from '@/components/modals/TaskFormModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { showToast } from '@/components/ui/Toast';
import {
  playActionSound,
  playCheckSound,
  playDeleteSound,
  playStarSound,
  playSuccessSound,
  playUncheckSound,
} from '@/utils/audio';
import { buildCategoryMap, getCategoryErrorMessage } from '@/utils/categoryUtils';
import {
  formatToDateString,
  parseToDate,
  toLocalDate,
} from '@/utils/dateUtils';
import {
  sortIncompleteTasks,
  sortCompletedTasks,
  QuickFilter,
  filterTask,
  matchesQuickFilter,
} from '@/utils/taskUtils';
import { FlipSnapshot, captureFlipSnapshot, playFlipSnapshot } from '@/utils/flipAnimation';
import { useIsDesktop } from '@/hooks/useIsDesktop';

const PENDING_LIST_BATCH_SIZE = 30;
const COMPLETED_LIST_BATCH_SIZE = 20;

export function TasksPage() {
  const { user, loading: authLoading } = useAuth();
  const { lang, t, pick } = useLanguage();
  const isDesktop = useIsDesktop();
  const {
    registerRefreshTasks,
    registerRefreshTaskPresets,
    registerRefreshCategories,
    refreshAnalytics,
  } = useDataRefresh();
  const [tasks, setTasks] = useState<Task[]>([]);
  const tasksRef = useRef(tasks);
  const [categories, setCategories] = useState<Category[]>([]);
  const [presets, setPresets] = useState<TaskPreset[]>([]);
  const [activePresetId, setActivePresetId] = useState('');
  const [isPresetDropdownOpen, setIsPresetDropdownOpen] = useState(false);
  const [isManagePresetsOpen, setIsManagePresetsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // View mode: 'list' or 'table'
  const [viewMode, setViewMode] = useState<'list' | 'table'>('list');
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState(false);
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);

  // Search and filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Progressive list rendering state (keeps 100-1000+ tasks snappy)
  const [visiblePendingCount, setVisiblePendingCount] = useState(PENDING_LIST_BATCH_SIZE);
  const [visibleCompletedCount, setVisibleCompletedCount] = useState(COMPLETED_LIST_BATCH_SIZE);
  const [isCompletedExpanded, setIsCompletedExpanded] = useState(true);

  // Isolated Add / Edit modal open triggers (form typing state lives inside TaskFormModal)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModalInitialDueDate, setAddModalInitialDueDate] = useState('');
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Delete confirmation & toggling state
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [togglingTaskId, setTogglingTaskId] = useState<string | null>(null);

  // FLIP list-glide refs for Pending Tasks reordering & completions
  const pendingTasksListRef = useRef<HTMLDivElement>(null);
  const pendingTaskFlipRef = useRef<FlipSnapshot | null>(null);

  const capturePendingTasksFlip = useCallback(() => {
    pendingTaskFlipRef.current = captureFlipSnapshot(
      pendingTasksListRef.current,
      '[data-task-card-id]',
      'data-task-card-id'
    );
  }, []);

  // Update tasksRef whenever tasks changes
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  // Reset progressive list counts when switching period or filters
  useEffect(() => {
    setVisiblePendingCount(PENDING_LIST_BATCH_SIZE);
    setVisibleCompletedCount(COMPLETED_LIST_BATCH_SIZE);
  }, [activePresetId, searchQuery, categoryFilter, quickFilter]);

  // Load tasks when user changes
  useEffect(() => {
    if (!user) {
      setTasks([]);
      setCategories([]);
      setPresets([]);
      setLoadError(null);
      setLoading(false);
      return;
    }

    const loadData = async () => {
      try {
        setLoading(true);
        await Promise.all([loadTasks(), loadCategories(), loadPresets()]);
      } catch (err) {
        console.error('Error loading data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [user]);

  // Register refresh function with DataRefreshContext
  useEffect(() => {
    registerRefreshTasks(() => {
      loadTasks();
    });
  }, [registerRefreshTasks]);

  // Register preset refresh function with DataRefreshContext
  useEffect(() => {
    registerRefreshTaskPresets(() => {
      loadPresets();
    });
  }, [registerRefreshTaskPresets]);

  // Register categories refresh function with DataRefreshContext
  useEffect(() => {
    registerRefreshCategories(() => {
      loadCategories();
    });
  }, [registerRefreshCategories]);

  useEffect(() => {
    if (!isPresetDropdownOpen) return;
    const closeDropdown = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest('.routine-dropdown-container')) setIsPresetDropdownOpen(false);
    };
    document.addEventListener('click', closeDropdown);
    return () => document.removeEventListener('click', closeDropdown);
  }, [isPresetDropdownOpen]);

  const loadTasks = useCallback(async () => {
    if (!user) return;
    try {
      setLoadError(null);
      const userTasks = await getUserTasks(user.uid);
      setTasks(userTasks);
    } catch (err) {
      const message = 'Could not load tasks. Refresh and try again.';
      setLoadError(message);
      console.error('Error loading tasks:', err);
    }
  }, [user]);

  const loadCategories = async () => {
    if (!user) return;

    try {
      // Ensure default categories exist before loading (uses lock to prevent duplicates)
      await ensureDefaultCategories(user.uid);

      const userCategories = await getUserCategories(user.uid);
      setCategories(userCategories);
    } catch (err) {
      showToast(getCategoryErrorMessage(err), 'error');
      console.error('Error loading categories:', err);
    }
  };

  const loadPresets = async () => {
    if (!user) return;
    try {
      const userPresets = await getUserTaskPresets(user.uid);
      setPresets(userPresets);
      const active = userPresets.find((preset) => preset.isActive) || userPresets[0];
      if (active) {
        setActivePresetId(active.id);
      }
    } catch (err) {
      console.error('Error loading task presets:', err);
      showToast('Could not load task presets. Check Firestore permissions.', 'error');
    }
  };

  const retryLoadData = async () => {
    await Promise.all([loadTasks(), loadCategories(), loadPresets()]);
  };

  const handleOpenAddModal = useCallback((dueDateStr = '') => {
    setAddModalInitialDueDate(dueDateStr);
    setIsAddModalOpen(true);
  }, []);

  const handleCloseAddModal = useCallback(() => {
    setIsAddModalOpen(false);
  }, []);

  const handleCreateTaskSubmit = useCallback(async (data: TaskFormSubmitData) => {
    if (!user) return;

    const initialCompleted =
      data.subtasks.length > 0 && data.subtasks.every((st) => st.isCompleted);

    const createdTaskId = await createTask(user.uid, {
      title: data.title,
      description: data.description,
      category: data.category,
      dueDate: data.dueDate,
      isCompleted: initialCompleted,
      setId: data.setId,
      subtasks: data.subtasks,
      linkChip: data.linkChip,
      linkChips: data.linkChips.length > 0 ? data.linkChips : undefined,
    });

    const now = new Date();
    const newTask: Task = {
      id: createdTaskId,
      userId: user.uid,
      title: data.title,
      description: data.description,
      category: data.category,
      dueDate: data.dueDate,
      isCompleted: initialCompleted,
      isStarred: false,
      setId: data.setId,
      subtasks: data.subtasks,
      linkChip: data.linkChip,
      linkChips: data.linkChips.length > 0 ? data.linkChips : undefined,
      createdAt: now,
      updatedAt: now,
    };

    // Update local state immediately without triggering a full collection re-fetch
    setTasks((prev) => [newTask, ...prev]);
    setIsAddModalOpen(false);
    if (initialCompleted) {
      playSuccessSound();
    } else {
      playActionSound();
    }
  }, [user]);

  const handleToggleCompletion = useCallback(async (taskId: string, currentStatus: boolean) => {
    const task = tasksRef.current.find((t) => t.id === taskId);
    if (!task) return;

    const newStatus = !currentStatus;
    if (newStatus) {
      playSuccessSound();
    } else {
      playUncheckSound();
    }

    const previousSubtasks = task.subtasks;
    const updatedSubtasks =
      task.subtasks && task.subtasks.length > 0
        ? task.subtasks.map((st) => ({ ...st, isCompleted: newStatus }))
        : task.subtasks;

    const updatesToSave: Partial<Task> = { isCompleted: newStatus };
    if (updatedSubtasks && updatedSubtasks.length > 0) {
      updatesToSave.subtasks = updatedSubtasks;
    }

    // Instant optimistic UI update (zero blocking spinner, zero memo invalidation)
    capturePendingTasksFlip();
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              isCompleted: newStatus,
              subtasks: updatedSubtasks,
            }
          : t
      )
    );

    try {
      await updateTask(taskId, updatesToSave);
    } catch (err) {
      // Revert smoothly on error
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                isCompleted: currentStatus,
                subtasks: previousSubtasks,
              }
            : t
        )
      );
      showToast('Task update failed. Please try again.', 'error');
      console.error('Error updating task:', err);
    }
  }, []);

  const handleToggleStar = useCallback(async (taskId: string, currentStarred: boolean) => {
    const newStarred = !currentStarred;
    if (newStarred) {
      playStarSound();
    } else {
      playUncheckSound();
    }

    // Optimistic state update
    capturePendingTasksFlip();
    setTasks((prevTasks) =>
      prevTasks.map((t) => (t.id === taskId ? { ...t, isStarred: newStarred } : t))
    );

    try {
      await toggleTaskStar(taskId, newStarred);
    } catch (err) {
      showToast('Failed to update star status. Please try again.', 'error');
      console.error('Error toggling task star:', err);
      await loadTasks();
    }
  }, [loadTasks]);

  const handleToggleTaskSubtask = useCallback(async (taskId: string, subtaskId: string) => {
    // Read the current state from ref to avoid stale closure
    const currentTask = tasksRef.current.find((t) => t.id === taskId);
    if (!currentTask) return;

    const wasAlreadyComplete = currentTask.isCompleted;
    const currentSubtasks = currentTask.subtasks || [];
    const targetSubtask = currentSubtasks.find((st) => st.id === subtaskId);
    const nextSubtaskDone = targetSubtask ? !targetSubtask.isCompleted : true;
    const updatedSubtasks = currentSubtasks.map((st) =>
      st.id === subtaskId ? { ...st, isCompleted: !st.isCompleted } : st
    );
    
    // When all subtasks are checked: mark task as complete
    // When any subtask is unchecked: mark task as incomplete
    const isTaskNowComplete = updatedSubtasks.length > 0 && updatedSubtasks.every((st) => st.isCompleted);

    // Instant tactile audio feedback
    if (isTaskNowComplete && !wasAlreadyComplete) {
      playSuccessSound();
    } else if (nextSubtaskDone) {
      playCheckSound();
    } else {
      playUncheckSound();
    }

    // Optimistic update
    capturePendingTasksFlip();
    setTasks((prevTasks) =>
      prevTasks.map((t) => {
        if (t.id === taskId) {
          return {
            ...t,
            subtasks: updatedSubtasks,
            isCompleted: isTaskNowComplete,
          };
        }
        return t;
      })
    );

    try {
      await updateTask(taskId, {
        subtasks: updatedSubtasks,
        isCompleted: isTaskNowComplete,
      });
      
      // Only show toast after successful save
      if (isTaskNowComplete && !wasAlreadyComplete) {
        showToast(
          pick('All subtasks completed! Task marked as done 🎉', 'ทำงานย่อยครบแล้ว! ทำเครื่องหมายงานเสร็จสิ้น 🎉'),
          'success'
        );
      }
    } catch (err) {
      console.error('Error toggling subtask:', err);
      showToast('Subtask update failed. Please try again.', 'error');
      // Reload tasks to revert optimistic update
      await loadTasks();
    }
  }, []);

  const handleUpdateTaskSubtaskDueDate = useCallback(async (taskId: string, subtaskId: string, dueDate: string | null) => {
    const currentTask = tasksRef.current.find((t) => t.id === taskId);
    if (!currentTask) return;

    const currentSubtasks = currentTask.subtasks || [];
    const updatedSubtasks = currentSubtasks.map((st) =>
      st.id === subtaskId ? { ...st, dueDate: dueDate || null } : st
    );

    // Optimistic update
    setTasks((prevTasks) =>
      prevTasks.map((t) => (t.id === taskId ? { ...t, subtasks: updatedSubtasks } : t))
    );

    try {
      await updateTask(taskId, {
        subtasks: updatedSubtasks,
      });
    } catch (err) {
      console.error('Error updating subtask due date:', err);
      showToast('Failed to update subtask due date.', 'error');
      await loadTasks();
    }
  }, [loadTasks]);

  const handleMoveTaskDate = useCallback(async (taskId: string, targetDateKey: string) => {
    const currentTask = tasksRef.current.find((t) => t.id === taskId);
    if (!currentTask) return;

    const previousDueDate = currentTask.dueDate;
    const targetDate = parseToDate(targetDateKey);

    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, dueDate: targetDate } : t))
    );
    playActionSound();

    try {
      await updateTask(taskId, { dueDate: targetDate });
      showToast(
        pick(
          `Moved "${currentTask.title}" to ${formatShortDueDateLocalized(targetDate, lang)}`,
          `ย้าย "${currentTask.title}" ไปวันที่ ${formatShortDueDateLocalized(targetDate, lang)}`
        ),
        'success'
      );
    } catch (err) {
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, dueDate: previousDueDate } : t))
      );
      console.error('Error moving task date:', err);
      showToast('Could not move task. Please try again.', 'error');
    }
  }, []);

  const handleDuplicateTaskToDate = useCallback(
    async (task: Task, targetDateKey: string) => {
      if (!user) return;

      const targetDate = parseToDate(targetDateKey);
      const duplicateTitle = task.title.endsWith('(Copy)') ? task.title : `${task.title} (Copy)`;
      const tempId = `temp-dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      let dayOffsetMs = 0;
      if (task.dueDate) {
        const origStart = new Date(
          task.dueDate.getFullYear(),
          task.dueDate.getMonth(),
          task.dueDate.getDate()
        );
        dayOffsetMs = targetDate.getTime() - origStart.getTime();
      }

      const clonedSubtasks = (task.subtasks || []).map((st, index) => {
        let shiftedDueDate = st.dueDate;
        if (st.dueDate && dayOffsetMs !== 0) {
          const parsed = toLocalDate(st.dueDate);
          if (parsed) {
            shiftedDueDate = formatToDateString(new Date(parsed.getTime() + dayOffsetMs));
          }
        }
        return {
          id: `st-${Date.now()}-${index}`,
          title: st.title,
          isCompleted: false,
          ...(shiftedDueDate ? { dueDate: shiftedDueDate } : {}),
        };
      });

      const now = new Date();
      const optimisticTask: Task = {
        ...task,
        id: tempId,
        title: duplicateTitle,
        dueDate: targetDate,
        isCompleted: false,
        subtasks: clonedSubtasks,
        createdAt: now,
        updatedAt: now,
      };

      setTasks((prev) => [optimisticTask, ...prev]);
      playActionSound();

      try {
        const createdId = await duplicateTask(user.uid, task, { dueDate: targetDate });
        setTasks((prev) =>
          prev.map((t) => (t.id === tempId ? { ...t, id: createdId } : t))
        );
        showToast(
          pick(
            `Duplicated "${duplicateTitle}" to ${formatShortDueDateLocalized(targetDate, lang)}`,
            `คัดลอก "${duplicateTitle}" ไปวันที่ ${formatShortDueDateLocalized(targetDate, lang)}`
          ),
          'success'
        );
      } catch (err) {
        setTasks((prev) => prev.filter((t) => t.id !== tempId));
        console.error('Error duplicating task to date:', err);
        showToast('Could not duplicate task. Please try again.', 'error');
      }
    },
    [user]
  );

  const handleMoveSubtaskDate = useCallback(
    async (taskId: string, subtaskId: string, targetDateKey: string) => {
      const currentTask = tasksRef.current.find((t) => t.id === taskId);
      const sourceSubtask = currentTask?.subtasks?.find((st) => st.id === subtaskId);
      if (!currentTask || !sourceSubtask) return;

      const updatedSubtasks = (currentTask.subtasks || []).map((st) =>
        st.id === subtaskId ? { ...st, dueDate: targetDateKey } : st
      );

      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, subtasks: updatedSubtasks } : t))
      );
      playActionSound();

      try {
        await updateTask(taskId, { subtasks: updatedSubtasks });
        showToast(
          pick(
            `Moved "${sourceSubtask.title}" to ${formatShortDueDateLocalized(parseToDate(targetDateKey), lang)}`,
            `ย้าย "${sourceSubtask.title}" ไปวันที่ ${formatShortDueDateLocalized(parseToDate(targetDateKey), lang)}`
          ),
          'success'
        );
      } catch (err) {
        console.error('Error moving subtask date:', err);
        showToast('Could not move subtask. Please try again.', 'error');
        await loadTasks();
      }
    },
    [loadTasks]
  );

  const handleDuplicateSubtaskToDate = useCallback(
    async (taskId: string, subtaskId: string, targetDateKey: string) => {
      const currentTask = tasksRef.current.find((t) => t.id === taskId);
      if (!currentTask || !Array.isArray(currentTask.subtasks)) return;

      const sourceIndex = currentTask.subtasks.findIndex((st) => st.id === subtaskId);
      if (sourceIndex === -1) return;

      const sourceSubtask = currentTask.subtasks[sourceIndex];
      const duplicateTitle = sourceSubtask.title.endsWith('(Copy)')
        ? sourceSubtask.title
        : `${sourceSubtask.title} (Copy)`;

      const newSubtask = {
        id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: duplicateTitle,
        isCompleted: false,
        dueDate: targetDateKey,
      };

      const updatedSubtasks = [
        ...currentTask.subtasks.slice(0, sourceIndex + 1),
        newSubtask,
        ...currentTask.subtasks.slice(sourceIndex + 1),
      ];
      const shouldReopenParent = Boolean(currentTask.isCompleted);

      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                subtasks: updatedSubtasks,
                ...(shouldReopenParent ? { isCompleted: false } : {}),
              }
            : t
        )
      );
      playActionSound();

      try {
        await updateTask(taskId, {
          subtasks: updatedSubtasks,
          ...(shouldReopenParent ? { isCompleted: false } : {}),
        });
        showToast(
          pick(
            `Duplicated "${duplicateTitle}" to ${formatShortDueDateLocalized(parseToDate(targetDateKey), lang)}`,
            `คัดลอก "${duplicateTitle}" ไปวันที่ ${formatShortDueDateLocalized(parseToDate(targetDateKey), lang)}`
          ),
          'success'
        );
      } catch (err) {
        console.error('Error duplicating subtask to date:', err);
        showToast('Could not duplicate subtask. Please try again.', 'error');
        await loadTasks();
      }
    },
    [loadTasks]
  );

  const handleBulkSetCompletion = useCallback(async (taskIds: string[], isCompleted: boolean) => {
    if (taskIds.length === 0) return;

    if (isCompleted) {
      playSuccessSound();
    } else {
      playUncheckSound();
    }

    try {
      const idSet = new Set(taskIds);
      const currentTasks = tasksRef.current;

      // Prepare updates for each task - update subtasks to match the task completion status
      const updatePromises = taskIds.map((taskId) => {
        const task = currentTasks.find((t) => t.id === taskId);
        if (!task) return updateTask(taskId, { isCompleted });

        if (task.subtasks && task.subtasks.length > 0) {
          const updatedSubtasks = task.subtasks.map((st) => ({ ...st, isCompleted }));
          return updateTask(taskId, { isCompleted, subtasks: updatedSubtasks });
        }

        return updateTask(taskId, { isCompleted });
      });

      await Promise.all(updatePromises);

      setTasks((prev) =>
        prev.map((task) => {
          if (idSet.has(task.id)) {
            const updatedSubtasks =
              task.subtasks && task.subtasks.length > 0
                ? task.subtasks.map((st) => ({ ...st, isCompleted }))
                : task.subtasks;

            return {
              ...task,
              isCompleted,
              subtasks: updatedSubtasks,
            };
          }
          return task;
        })
      );

      showToast(
        isCompleted
          ? pick(`Marked ${taskIds.length} task(s) as completed.`, `ทำเครื่องหมายเสร็จแล้ว ${taskIds.length} งาน`)
          : pick(`Moved ${taskIds.length} task(s) back to pending.`, `ย้าย ${taskIds.length} งานกลับไปค้างอยู่`),
        'success'
      );
    } catch (err) {
      showToast('Bulk update failed. Please try again.', 'error');
      console.error('Error bulk updating tasks:', err);
      await loadTasks();
    }
  }, [loadTasks]);

  const handleBulkDelete = useCallback(async (taskIds: string[]) => {
    if (taskIds.length === 0) return;

    try {
      await Promise.all(taskIds.map((taskId) => deleteTask(taskId)));
      const idSet = new Set(taskIds);
      setTasks((prev) => prev.filter((task) => !idSet.has(task.id)));
      playDeleteSound();
      showToast(pick(`Deleted ${taskIds.length} task(s).`, `ลบ ${taskIds.length} งานเรียบร้อย`), 'success');
    } catch (err) {
      showToast('Bulk delete failed. Please try again.', 'error');
      console.error('Error bulk deleting tasks:', err);
      await loadTasks();
    }
  }, [loadTasks]);

  const handleDuplicateTask = useCallback(async (task: Task) => {
    if (!user) return;
    try {
      setTogglingTaskId(task.id);
      await duplicateTask(user.uid, task);
      await loadTasks();
      playActionSound();
      showToast(
        pick(`Duplicated "${task.title}" successfully.`, `คัดลอก "${task.title}" เรียบร้อย`),
        'success'
      );
    } catch (err) {
      showToast('Could not duplicate task. Please try again.', 'error');
      console.error('Error duplicating task:', err);
    } finally {
      setTogglingTaskId(null);
    }
  }, [user, loadTasks]);

  const handleBulkDuplicate = useCallback(async (taskIds: string[]) => {
    if (!user || taskIds.length === 0) return;
    try {
      const idSet = new Set(taskIds);
      const tasksToDuplicate = tasksRef.current.filter((t) => idSet.has(t.id));
      await Promise.all(tasksToDuplicate.map((task) => duplicateTask(user.uid, task)));
      await loadTasks();
      playActionSound();
      showToast(
        pick(`Duplicated ${tasksToDuplicate.length} task(s).`, `คัดลอก ${tasksToDuplicate.length} งานเรียบร้อย`),
        'success'
      );
    } catch (err) {
      showToast('Bulk duplicate failed. Please try again.', 'error');
      console.error('Error bulk duplicating tasks:', err);
      await loadTasks();
    }
  }, [user, loadTasks]);

  const handleEditTask = useCallback((task: Task) => {
    setEditingTask(task);
  }, []);

  const handleCloseEditModal = useCallback(() => {
    setEditingTask(null);
  }, []);

  const handleSaveEditSubmit = useCallback(async (data: TaskFormSubmitData) => {
    if (!editingTask) return;
    const taskId = editingTask.id;
    const currentTask = tasksRef.current.find((t) => t.id === taskId) || editingTask;
    const wasCompleted = currentTask.isCompleted ?? false;
    const isCompleted =
      data.subtasks.length > 0
        ? data.subtasks.every((st) => st.isCompleted)
        : wasCompleted;

    const updates: any = {
      title: data.title,
      description: data.description,
      category: data.category,
      dueDate: data.dueDate,
      setId: data.setId,
      isCompleted,
      linkChip: data.linkChip || null,
      linkChips: data.linkChips,
    };

    if (data.subtasks.length > 0 || (currentTask.subtasks && currentTask.subtasks.length > 0)) {
      updates.subtasks = data.subtasks;
    }

    await updateTask(taskId, updates);

    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              title: data.title,
              description: data.description,
              category: data.category,
              dueDate: data.dueDate,
              setId: data.setId,
              subtasks: updates.subtasks !== undefined ? data.subtasks : t.subtasks,
              isCompleted,
              linkChip: data.linkChip,
              linkChips: data.linkChips.length > 0 ? data.linkChips : undefined,
            }
          : t
      )
    );

    setEditingTask(null);
    if (isCompleted && !wasCompleted) {
      playSuccessSound();
      showToast(
        pick('All subtasks completed! Task marked as done 🎉', 'ทำงานย่อยครบแล้ว! ทำเครื่องหมายงานเสร็จสิ้น 🎉'),
        'success'
      );
    } else if (!isCompleted && wasCompleted) {
      playUncheckSound();
      showToast(pick('Task moved back to pending.', 'ย้ายงานกลับไปสถานะค้างอยู่แล้ว'), 'info');
    } else {
      playActionSound();
    }
  }, [editingTask]);

  const handleDeleteTask = useCallback((taskId: string) => {
    setDeletingTaskId(taskId);
  }, []);

  const handleDeleteTaskDirect = useCallback(async (taskId: string) => {
    const targetTask = tasksRef.current.find((t) => t.id === taskId);
    try {
      await deleteTask(taskId);
      capturePendingTasksFlip();
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      playDeleteSound();
      showToast(
        targetTask
          ? pick(`Deleted "${targetTask.title}"`, `ลบ "${targetTask.title}" แล้ว`)
          : pick('Task deleted.', 'ลบงานแล้ว'),
        'success'
      );
    } catch (err) {
      showToast('Could not delete this task. Please try again.', 'error');
      console.error('Error deleting task:', err);
    }
  }, []);

  const handleDeleteSubtaskDirect = useCallback(
    async (taskId: string, subtaskId: string) => {
      const currentTask = tasksRef.current.find((t) => t.id === taskId);
      if (!currentTask || !Array.isArray(currentTask.subtasks)) return;

      const targetSubtask = currentTask.subtasks.find((st) => st.id === subtaskId);
      if (!targetSubtask) return;

      const updatedSubtasks = currentTask.subtasks.filter((st) => st.id !== subtaskId);
      const nextIsCompleted =
        updatedSubtasks.length > 0
          ? updatedSubtasks.every((st) => st.isCompleted)
          : currentTask.isCompleted;

      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, subtasks: updatedSubtasks, isCompleted: nextIsCompleted } : t
        )
      );
      playDeleteSound();

      try {
        await updateTask(taskId, { subtasks: updatedSubtasks, isCompleted: nextIsCompleted });
        showToast(
          pick(`Deleted subtask "${targetSubtask.title}"`, `ลบงานย่อย "${targetSubtask.title}" แล้ว`),
          'success'
        );
      } catch (err) {
        console.error('Error deleting subtask:', err);
        showToast('Could not delete subtask. Please try again.', 'error');
        await loadTasks();
      }
    },
    [loadTasks]
  );

  const handleConfirmDelete = async () => {
    if (!deletingTaskId) return;

    try {
      await deleteTask(deletingTaskId);
      capturePendingTasksFlip();
      setTasks((prev) => prev.filter((t) => t.id !== deletingTaskId));
      setDeletingTaskId(null);
      playDeleteSound();
    } catch (err) {
      showToast('Could not delete this task. Please try again.', 'error');
      console.error('Error deleting task:', err);
      setDeletingTaskId(null);
    }
  };

  const handleCancelDelete = () => {
    setDeletingTaskId(null);
  };

  if (authLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 md:pt-6 pb-8 md:pb-12">
        <div className="glass-card p-8 md:p-12 text-center">
          <div className="flex justify-center mb-3">
            <div className="w-8 h-8 border-4 border-purple-200 border-t-purple-600 rounded-full animate-spin"></div>
          </div>
          <p className="text-gray-600">{t.common.loadingAccount}</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">{t.common.pleaseSignIn}</h1>
          <p className="text-gray-600">{pick('You need to be logged in to access tasks.', 'กรุณาเข้าสู่ระบบเพื่อใช้งานรายการงาน')}</p>
        </div>
      </div>
    );
  }

  const sortedPresets = useMemo(() => sortByCreationAndOrder(presets), [presets]);

  const activePreset = useMemo(
    () => presets.find((preset) => preset.id === activePresetId) || presets[0],
    [presets, activePresetId]
  );
  const visibleTasks = useMemo(() => {
    if (!activePreset) return tasks;
    const defaultPresetId = presets[0]?.id;
    return tasks.filter((task) => task.setId ? task.setId === activePreset.id : activePreset.id === defaultPresetId);
  }, [tasks, presets, activePreset]);

  const handleActivatePreset = async (presetId: string) => {
    if (!user || presetId === activePresetId) {
      setIsPresetDropdownOpen(false);
      return;
    }

    const previousPresetId = activePresetId;

    // Optimistic Update: Instantly update active state & close dropdown
    setActivePresetId(presetId);
    handleClearFilters();
    setPresets((previous) =>
      previous.map((preset) => ({ ...preset, isActive: preset.id === presetId }))
    );
    setIsPresetDropdownOpen(false);

    try {
      await setActiveTaskPreset(user.uid, presetId);
    } catch (err) {
      console.error('Error activating task preset:', err);
      // Revert on failure
      setActivePresetId(previousPresetId);
      setPresets((previous) =>
        previous.map((preset) => ({ ...preset, isActive: preset.id === previousPresetId }))
      );
      showToast('Could not switch task preset.', 'error');
    }
  };

  const handleCreatePreset = async (name: string, color: string) => {
    if (!user) return;
    const ordered = sortByCreationAndOrder(presets);
    const maxOrder = ordered.reduce(
      (max, p, idx) => Math.max(max, typeof p.order === 'number' ? p.order : idx),
      -1
    );
    const preset = await createTaskPreset(user.uid, name, color, false, maxOrder + 1);
    setPresets((previous) => sortByCreationAndOrder([...previous, preset]));
    refreshAnalytics();
    showToast(pick('Created period.', 'สร้าง Period เรียบร้อย'), 'success');
  };

  const handleUpdatePreset = async (presetId: string, updates: Partial<Pick<TaskPreset, 'name' | 'color'>>) => {
    await updateTaskPreset(presetId, updates);
    setPresets((previous) => previous.map((preset) => preset.id === presetId ? { ...preset, ...updates } : preset));
    refreshAnalytics();
    showToast(pick('Updated period.', 'อัปเดต Period เรียบร้อย'), 'success');
  };

  const handleReorderPresets = async (orderedIds: string[]) => {
    if (!user || orderedIds.length <= 1) return;
    const previousPresets = presets;
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    setPresets((prev) =>
      sortByCreationAndOrder(
        prev.map((p) => (orderMap.has(p.id) ? { ...p, order: orderMap.get(p.id)! } : p))
      )
    );
    try {
      await reorderTaskPresets(orderedIds);
      refreshAnalytics();
    } catch (err) {
      console.error('Error reordering task presets:', err);
      setPresets(previousPresets);
      showToast(pick('Could not save period order.', 'บันทึกลำดับ Period ไม่สำเร็จ'), 'error');
    }
  };

  const handleDeletePreset = async (presetId: string) => {
    if (!user || presets.length <= 1) return;
    const fallback = presets.find((preset) => preset.id !== presetId);
    if (!fallback) return;
    try {
      const defaultPresetId = presets[0]?.id;
      const tasksInPreset = tasks.filter((task) => task.setId === presetId || (!task.setId && presetId === defaultPresetId));
      await Promise.all(tasksInPreset.map((task) => deleteTask(task.id)));
      await deleteTaskPreset(presetId);
      setTasks((previous) => previous.filter((task) => !tasksInPreset.some((deletedTask) => deletedTask.id === task.id)));
      setPresets((previous) => previous.filter((preset) => preset.id !== presetId));
      if (presetId === activePresetId) await handleActivatePreset(fallback.id);
      showToast(pick('Deleted period and its tasks.', 'ลบ Period และงานภายในเรียบร้อย'), 'success');
    } catch (err) {
      console.error('Error deleting task preset:', err);
      showToast('Could not delete task preset.', 'error');
    }
  };

  const deferredSearchQuery = useDeferredValue(searchQuery);

  const filteredVisibleTasks = useMemo(() => {
    return visibleTasks.filter((task) =>
      filterTask(task, deferredSearchQuery, categoryFilter, quickFilter, categories)
    );
  }, [visibleTasks, deferredSearchQuery, categoryFilter, quickFilter, categories]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || categoryFilter !== 'all' || quickFilter !== 'all';
  const activeDrawerFilterCount =
    (categoryFilter !== 'all' ? 1 : 0) + (quickFilter !== 'all' ? 1 : 0);

  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    setCategoryFilter('all');
    setQuickFilter('all');
  }, []);

  const periodIncompleteCount = useMemo(
    () => visibleTasks.filter((t) => !t.isCompleted).length,
    [visibleTasks]
  );
  const periodCompletedCount = useMemo(
    () => visibleTasks.filter((t) => t.isCompleted).length,
    [visibleTasks]
  );
  const periodProgressPct =
    visibleTasks.length > 0 ? Math.round((periodCompletedCount / visibleTasks.length) * 100) : 0;

  // Quick filter live counts (computed on active period's tasks)
  const quickFilterCounts = useMemo<QuickFilterCounts>(() => {
    let overdue = 0;
    let today = 0;
    let week = 0;
    let starred = 0;

    for (const task of visibleTasks) {
      if (task.isStarred) starred++;
      if (!task.isCompleted) {
        if (matchesQuickFilter(task, 'overdue')) overdue++;
        if (matchesQuickFilter(task, 'today')) today++;
        if (matchesQuickFilter(task, 'week')) week++;
      }
    }

    return {
      all: visibleTasks.length,
      overdue,
      today,
      week,
      starred,
    };
  }, [visibleTasks]);

  const isAllCaughtUp = visibleTasks.length > 0 && periodIncompleteCount === 0;

  // Sync Analytics whenever tasks or categories mutate (debounced inside DataRefreshContext)
  const didMountTasksRef = useRef(false);
  useEffect(() => {
    if (!didMountTasksRef.current) {
      didMountTasksRef.current = true;
      return;
    }
    refreshAnalytics();
  }, [tasks, categories, presets, refreshAnalytics]);

  const categoryMap = useMemo(() => buildCategoryMap(categories), [categories]);

  const incompleteTasks = useMemo(
    () =>
      filteredVisibleTasks
        .filter((t) => !t.isCompleted)
        .sort(sortIncompleteTasks),
    [filteredVisibleTasks]
  );
  const completedTasks = useMemo(
    () =>
      filteredVisibleTasks
        .filter((t) => t.isCompleted)
        .sort(sortCompletedTasks),
    [filteredVisibleTasks]
  );

  const visibleIncompleteTasks = useMemo(
    () => incompleteTasks.slice(0, visiblePendingCount),
    [incompleteTasks, visiblePendingCount]
  );

  // Play smooth FLIP list glide whenever pending tasks reorder, star, complete, or delete
  useLayoutEffect(() => {
    const snapshot = pendingTaskFlipRef.current;
    if (!snapshot) return;
    pendingTaskFlipRef.current = null;
    playFlipSnapshot(pendingTasksListRef.current, snapshot, {
      selector: '[data-task-card-id]',
      idAttr: 'data-task-card-id',
      duration: 300,
    });
  }, [visibleIncompleteTasks]);
  const visibleCompletedTasks = useMemo(
    () => completedTasks.slice(0, visibleCompletedCount),
    [completedTasks, visibleCompletedCount]
  );

  const handleAddTaskForDate = useCallback(
    (dateStr: string) => {
      handleOpenAddModal(dateStr);
    },
    [handleOpenAddModal]
  );

  return (
    <div className="min-h-screen">
      <div className="max-w-3xl lg:max-w-6xl xl:max-w-7xl mx-auto px-3 sm:px-6 pt-3.5 sm:pt-4 md:pt-2 pb-6 md:pb-12">
        {/* Hero Dashboard Overview Banner */}
        <div className="hero-banner-compact glass-card p-4 sm:p-5 mb-4 sm:mb-5 bg-gradient-to-br from-[#3b0764] via-[#581c87] to-[#701a75] text-white rounded-3xl border border-pink-400/30 shadow-xl shadow-fuchsia-950/40 relative overflow-hidden">
          <div className="absolute -right-12 -bottom-12 w-48 h-48 bg-pink-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -left-12 -top-12 w-48 h-48 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col gap-3.5">
            {/* Row 1: Title + Action Buttons */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 border border-white/25 backdrop-blur-md shadow-2xs shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-amber-300" />
                </div>
                <div className="min-w-0 flex items-center gap-2 flex-wrap">
                  <h1 className="hero-banner-title text-lg sm:text-2xl font-black text-white tracking-tight">
                    {t.tasks.hubTitle}
                  </h1>
                  {isAllCaughtUp && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/25 border border-emerald-300/45 text-emerald-200 text-[10.5px] font-extrabold">
                      <Sparkles className="w-3 h-3 text-emerald-300" />
                      {t.tasks.allCaughtUp}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 sm:flex sm:items-center gap-1.5 sm:gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setIsCalendarModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-2 sm:py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-xl backdrop-blur-md transition-all text-[11px] sm:text-sm font-bold whitespace-nowrap shadow-2xs min-w-0"
                  title={t.calendar.title}
                >
                  <CalendarDays className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-pink-200 shrink-0" />
                  <span className="truncate">{t.tasks.calendar}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsCategoriesModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-2 sm:py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-xl backdrop-blur-md transition-all text-[11px] sm:text-sm font-bold whitespace-nowrap shadow-2xs min-w-0"
                  title={t.tasks.categories}
                >
                  <FolderTree className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-200 shrink-0" />
                  <span className="truncate">{t.tasks.categories}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenAddModal()}
                  className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-2 sm:py-2.5 bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white rounded-xl shadow-[0_8px_20px_rgba(244,63,94,0.3)] hover:shadow-[0_12px_28px_rgba(244,63,94,0.4)] hover:-translate-y-0.5 transition-all text-[11px] sm:text-sm font-extrabold whitespace-nowrap min-w-0"
                >
                  <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5] shrink-0" />
                  <span className="truncate">{t.tasks.addTask}</span>
                </button>
              </div>
            </div>

            {/* Row 2: 4-KPI Summary Strip + Embedded Progress Bar */}
            <div className="hero-banner-stats bg-white/10 backdrop-blur-md p-2.5 sm:p-3 rounded-2xl border border-white/15 space-y-2.5">
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2 text-center">
                <div className="px-1 min-w-0">
                  <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                    {t.tasks.pending}
                  </div>
                  <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-amber-300">
                    {periodIncompleteCount}
                  </div>
                </div>
                <div className="px-1 border-l border-white/15 min-w-0">
                  <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                    {t.tasks.done}
                  </div>
                  <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 hidden sm:inline shrink-0" />
                    <span>{periodCompletedCount}</span>
                  </div>
                </div>
                <div className="px-1 border-l border-white/15 min-w-0">
                  <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                    {t.tasks.overdue}
                  </div>
                  <div
                    className={`hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black ${
                      quickFilterCounts.overdue > 0 ? 'text-rose-300' : 'text-white'
                    }`}
                  >
                    {quickFilterCounts.overdue > 0 && (
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-300 hidden sm:inline shrink-0" />
                    )}
                    <span>{quickFilterCounts.overdue}</span>
                  </div>
                </div>
                <div className="px-1 border-l border-white/15 min-w-0">
                  <div className="text-[9.5px] sm:text-[11px] text-purple-200 uppercase font-bold tracking-wider truncate">
                    {t.tasks.progress}
                  </div>
                  <div className="hero-banner-stats-val mt-0.5 flex items-center justify-center gap-1 leading-tight tabular-nums text-sm sm:text-lg font-black text-pink-300">
                    {periodProgressPct}%
                  </div>
                </div>
              </div>

              <div className="w-full h-2 rounded-full bg-black/25 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isAllCaughtUp
                      ? 'bg-gradient-to-r from-emerald-400 to-teal-300'
                      : 'bg-gradient-to-r from-amber-300 via-pink-400 to-fuchsia-400'
                  }`}
                  style={{ width: `${visibleTasks.length === 0 ? 0 : periodProgressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Streamlined Glass Toolbar (Desktop: 1–2 airy rows | Mobile: 2 slim rows + Filter drawer) */}
        <div className="relative z-20 mb-4 sm:mb-5 glass-card rounded-2xl border border-purple-200/70 bg-white/95 p-2 sm:p-2.5 flex flex-col gap-2">
          {/* Primary Row */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-2">
            {/* Period + View Toggle (1 compact row on mobile, left group on desktop) */}
            <div className="flex items-center gap-1.5 sm:gap-2 lg:shrink-0">
              {/* View Toggle */}
              <div className="flex items-center gap-0.5 bg-purple-50/80 rounded-xl p-1 shrink-0 order-2 lg:order-1">
                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => setViewMode('list')}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    viewMode === 'list'
                      ? 'bg-purple-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-white/80'
                  }`}
                  aria-pressed={viewMode === 'list'}
                  aria-label="List view"
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.common.list}</span>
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

              {/* Period Selector (with Manage Periods tucked inside dropdown!) */}
              <div className="relative routine-dropdown-container min-w-0 flex-1 lg:w-48 lg:flex-initial order-1 lg:order-2">
                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => setIsPresetDropdownOpen(!isPresetDropdownOpen)}
                  className="flex h-9 w-full items-center justify-between rounded-xl bg-purple-50/80 hover:bg-purple-100/80 px-2.5 sm:px-3 text-xs sm:text-sm font-semibold text-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                  aria-expanded={isPresetDropdownOpen}
                >
                  <div className="flex items-center gap-1.5 sm:gap-2 truncate">
                    <Layers className="h-3.5 w-3.5 flex-shrink-0 text-purple-600" />
                    <span
                      className="h-2 w-2 flex-shrink-0 rounded-full"
                      style={{ backgroundColor: activePreset?.color || '#C084FC' }}
                    />
                    <span className="truncate font-bold text-slate-900">
                      {activePreset?.name || ''}
                    </span>
                  </div>
                  <ChevronDown
                    className={`ml-1.5 h-3.5 w-3.5 flex-shrink-0 text-purple-500 transition-transform duration-200 ${
                      isPresetDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isPresetDropdownOpen && (
                  <div className="modal-enter absolute left-0 top-full z-[120] mt-1.5 w-60 rounded-2xl border border-purple-200 bg-white py-1.5 shadow-[0_16px_36px_rgba(88,28,135,0.22)]">
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {t.tasks.selectPeriod}
                    </div>
                    <div className="max-h-56 overflow-y-auto">
                      {sortedPresets.map((preset) => {
                        const isActive = preset.id === activePresetId;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            data-sound="switch"
                            onClick={() => handleActivatePreset(preset.id)}
                            className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors hover:bg-purple-50 sm:text-sm ${
                              isActive ? 'bg-purple-50 font-bold text-purple-900' : 'text-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 truncate">
                              <span
                                className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                                style={{ backgroundColor: preset.color || '#C084FC' }}
                              />
                              <span className="truncate">{preset.name}</span>
                            </div>
                            {isActive && (
                              <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 shrink-0">
                                {t.common.active}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-1 border-t border-purple-100 pt-1 px-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsPresetDropdownOpen(false);
                          setIsManagePresetsOpen(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-purple-700 hover:bg-purple-50 transition-colors"
                      >
                        <Settings2 className="h-3.5 w-3.5 text-purple-600 shrink-0" />
                        <span>{t.tasks.managePeriods}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Desktop Category Dropdown (hidden on mobile; lives in Filter drawer) */}
            {visibleTasks.length > 0 && (
              <div className="hidden lg:block lg:w-44 lg:shrink-0">
                <CategoryFilterDropdown
                  categories={categories}
                  categoryFilter={categoryFilter}
                  onCategoryFilterChange={setCategoryFilter}
                />
              </div>
            )}

            {/* Search + Mobile Filter Toggle */}
            {visibleTasks.length > 0 && (
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <div className="relative flex-1 min-w-0">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-purple-500 pointer-events-none" />
                  <input
                    aria-label="Search tasks"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.tasks.searchPlaceholder}
                    className="w-full h-9 pr-8 rounded-xl bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-transparent focus:border-purple-300 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all"
                    style={{ paddingLeft: '2.1rem' }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-purple-600 p-1 rounded-lg"
                      title="Clear search"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Mobile-only Filter Drawer Button */}
                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
                  aria-expanded={isMobileFiltersOpen}
                  className={`lg:hidden h-9 px-2.5 sm:px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors shrink-0 ${
                    isMobileFiltersOpen || activeDrawerFilterCount > 0
                      ? 'bg-purple-600 text-white shadow-2xs'
                      : 'bg-purple-50/80 text-purple-700 hover:bg-purple-100'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{t.common.filter}</span>
                  {activeDrawerFilterCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-white/25 text-[10px] leading-none font-black">
                      {activeDrawerFilterCount}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Desktop Quick Filter Strip (slim borderless row) */}
          {visibleTasks.length > 0 && (
            <div className="hidden lg:flex items-center justify-between gap-2 pt-1.5 border-t border-purple-100/70">
              <TaskQuickFilterPills
                quickFilter={quickFilter}
                onQuickFilterChange={setQuickFilter}
                counts={quickFilterCounts}
              />
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="text-xs font-bold text-purple-600 hover:text-purple-800 whitespace-nowrap shrink-0 px-1.5"
                >
                  {t.common.reset}
                </button>
              )}
            </div>
          )}

          {/* Mobile Collapsible Filter Drawer */}
          {visibleTasks.length > 0 && isMobileFiltersOpen && (
            <div className="lg:hidden pt-2 border-t border-purple-100/80 space-y-2 modal-enter">
              <div className="flex items-center gap-2">
                <CategoryFilterDropdown
                  categories={categories}
                  categoryFilter={categoryFilter}
                  onCategoryFilterChange={setCategoryFilter}
                  className="flex-1"
                />
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold shrink-0"
                  >
                    {t.common.reset}
                  </button>
                )}
              </div>
              <TaskQuickFilterPills
                quickFilter={quickFilter}
                onQuickFilterChange={setQuickFilter}
                counts={quickFilterCounts}
              />
            </div>
          )}
        </div>

        {/* Tasks Sections */}
        {loading ? (
          <div className="space-y-4">
            <div className="h-14 rounded-2xl skeleton-shimmer border border-purple-100/80" />
            <div className="space-y-3">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="glass-card p-4 sm:p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="h-6 w-6 rounded-lg skeleton-shimmer shrink-0" />
                    <div className="h-5 w-2/3 sm:w-1/2 rounded-lg skeleton-shimmer" />
                  </div>
                  <div className="flex items-center gap-2 pl-9">
                    <div className="h-5 w-16 rounded-md skeleton-shimmer" />
                    <div className="h-5 w-24 rounded-md skeleton-shimmer" />
                    <div className="h-5 w-20 rounded-md skeleton-shimmer" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : loadError && tasks.length === 0 ? (
          <div className="glass-card p-5 sm:p-8 md:p-12 text-center">
            <h2 className="text-lg sm:text-xl font-semibold text-gray-800 mb-2">{pick('Tasks unavailable', 'โหลดงานไม่สำเร็จ')}</h2>
            <p className="text-gray-600 mb-5">{loadError}</p>
            <button
              type="button"
              onClick={retryLoadData}
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-gradient-to-r from-purple-600 to-pink-500 text-white font-semibold hover:from-purple-700 hover:to-pink-600 transition"
            >
              {t.common.retry}
            </button>
          </div>
        ) : visibleTasks.length === 0 ? (
          <div className="glass-card p-6 sm:p-10 md:p-12 text-center rounded-3xl border border-purple-100 bg-white/95 shadow-sm">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-purple-600 via-fuchsia-600 to-pink-500 text-white flex items-center justify-center mx-auto mb-3.5 shadow-md shadow-purple-500/25">
              <ClipboardList className="w-7 h-7 stroke-[2.2] text-white drop-shadow-xs" />
            </div>
            <h2 className="text-lg sm:text-xl font-black text-gray-900 mb-1.5 tracking-tight">{t.tasks.noTasksInPeriod}</h2>
            <p className="text-xs sm:text-sm text-gray-600 mb-5 font-medium max-w-sm mx-auto">{t.tasks.noTasksInPeriodDesc}</p>
            <button
              type="button"
              onClick={() => handleOpenAddModal()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 hover:from-purple-700 hover:to-pink-600 text-white font-bold text-xs sm:text-sm shadow-md hover:shadow-lg transition-all hover:scale-[1.02]"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>{t.tasks.addTask}</span>
            </button>
          </div>
        ) : (
          <>
            {viewMode === 'table' ? (
              <div className="mb-6">
                <TasksTable
                  tasks={visibleTasks}
                  categories={categories}
                  searchQuery={searchQuery}
                  categoryFilter={categoryFilter}
                  quickFilter={quickFilter}
                  onToggleCompletion={handleToggleCompletion}
                  onToggleStar={handleToggleStar}
                  onToggleSubtask={handleToggleTaskSubtask}
                  onUpdateSubtaskDueDate={handleUpdateTaskSubtaskDueDate}
                  onEdit={handleEditTask}
                  onDuplicate={handleDuplicateTask}
                  onDelete={handleDeleteTask}
                  onBulkSetCompletion={handleBulkSetCompletion}
                  onBulkDuplicate={handleBulkDuplicate}
                  onBulkDelete={handleBulkDelete}
                  togglingTaskId={togglingTaskId}
                />
              </div>
            ) : (
              /* DESKTOP SPLIT FOCUS (Task List Left + Sticky Deadline Focus Right) */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 xl:gap-5 items-start">
                {/* LEFT COLUMN: Task Lists */}
                <div className="lg:col-span-8 min-w-0">
                  {filteredVisibleTasks.length === 0 && hasActiveFilters ? (
                    <div className="glass-card p-6 sm:p-10 text-center rounded-2xl border border-purple-100 bg-white/95 shadow-2xs mb-8">
                      <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center mx-auto mb-3">
                        <Search className="w-6 h-6" />
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-1">
                        {t.tasks.noTasksMatch}
                      </h3>
                      <p className="text-xs sm:text-sm text-gray-500 mb-4">
                        {pick('Try adjusting your search terms or clearing the selected filters.', 'ลองเปลี่ยนคำค้นหาหรือล้างตัวกรองที่เลือกไว้')}
                      </p>
                      <button
                        type="button"
                        onClick={handleClearFilters}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs sm:text-sm shadow-xs transition"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t.common.resetFilters}</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Incomplete Tasks Section */}
                      <div className="mb-7 sm:mb-8">
                        <div className="flex items-center justify-between mb-3 px-1 gap-2">
                          <h2 className="text-sm sm:text-base md:text-lg font-extrabold text-pink-950 flex items-center gap-2">
                            <ListTodo className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-pink-600" />
                            <span>{t.tasks.pendingTasks}</span>
                            <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-pink-100/90 text-pink-800 border border-pink-200/90">
                              {incompleteTasks.length}
                            </span>
                          </h2>

                          <button
                            type="button"
                            onClick={() => handleOpenAddModal()}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-200/90 text-xs font-bold transition shadow-2xs"
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>{t.common.add}</span>
                          </button>
                        </div>

                        {incompleteTasks.length === 0 ? (
                          hasActiveFilters ? (
                            <div className="glass-card p-6 sm:p-8 text-center rounded-2xl border border-purple-200/80 bg-white/95 shadow-2xs">
                              <div className="w-11 h-11 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center mx-auto mb-2.5">
                                <Search className="w-5 h-5" />
                              </div>
                              <h3 className="text-sm sm:text-base font-bold text-gray-900 mb-1">
                                {pick('No pending tasks match your filters', 'ไม่มีงานค้างที่ตรงกับตัวกรอง')}
                              </h3>
                              <p className="text-xs text-gray-500 font-medium mb-3">
                                {pick('There are no incomplete tasks matching the current filters.', 'ไม่มีงานที่ยังไม่เสร็จตรงตามเงื่อนไขที่เลือก')}
                              </p>
                              <button
                                type="button"
                                onClick={handleClearFilters}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 hover:bg-purple-100 text-xs font-bold transition"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>{t.common.resetFilters}</span>
                              </button>
                            </div>
                          ) : (
                            <div className="glass-card p-6 sm:p-8 text-center rounded-2xl border border-emerald-200/80 bg-emerald-50/30 shadow-2xs">
                              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 via-teal-500 to-green-500 text-white flex items-center justify-center mx-auto mb-3 shadow-md shadow-emerald-500/20">
                                <Sparkles className="w-6 h-6 text-white" />
                              </div>
                              <h3 className="text-base sm:text-lg font-extrabold text-emerald-950 mb-1">
                                {t.tasks.allCaughtUp} 🎉
                              </h3>
                              <p className="text-xs sm:text-sm text-emerald-700/90 font-medium">
                                {t.tasks.allDoneCongrats}
                              </p>
                            </div>
                          )
                        ) : (
                          <>
                            <div ref={pendingTasksListRef} className="space-y-2.5 sm:space-y-3 list-stagger">
                              {visibleIncompleteTasks.map((task) => (
                                <TaskItem
                                  key={task.id}
                                  task={task}
                                  matchedCategory={categoryMap.get(task.category)}
                                  onToggleCompletion={handleToggleCompletion}
                                  onToggleStar={handleToggleStar}
                                  onToggleSubtask={handleToggleTaskSubtask}
                                  onUpdateSubtaskDueDate={handleUpdateTaskSubtaskDueDate}
                                  onEdit={handleEditTask}
                                  onDuplicate={handleDuplicateTask}
                                  onDelete={handleDeleteTask}
                                  isToggling={togglingTaskId === task.id}
                                />
                              ))}
                            </div>
                            {incompleteTasks.length > PENDING_LIST_BATCH_SIZE && (
                              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                                {visiblePendingCount < incompleteTasks.length ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setVisiblePendingCount((prev) => prev + PENDING_LIST_BATCH_SIZE)
                                      }
                                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-pink-50 text-pink-800 border border-pink-200/90 text-xs sm:text-sm font-bold shadow-2xs transition"
                                    >
                                      <span>
                                        {pick(
                                          `Show ${Math.min(PENDING_LIST_BATCH_SIZE, incompleteTasks.length - visiblePendingCount)} more`,
                                          `แสดงเพิ่มอีก ${Math.min(PENDING_LIST_BATCH_SIZE, incompleteTasks.length - visiblePendingCount)} งาน`
                                        )}
                                      </span>
                                      <span className="text-pink-500 font-semibold">
                                        ({incompleteTasks.length - visiblePendingCount} {t.common.left})
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setVisiblePendingCount(incompleteTasks.length)}
                                      className="inline-flex items-center px-3.5 py-2 rounded-xl bg-pink-50/80 hover:bg-pink-100 text-pink-700 border border-pink-200/80 text-xs sm:text-sm font-semibold transition"
                                    >
                                      {pick(`Show all (${incompleteTasks.length})`, `แสดงทั้งหมด (${incompleteTasks.length})`)}
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setVisiblePendingCount(PENDING_LIST_BATCH_SIZE)}
                                    className="inline-flex items-center px-3.5 py-1.5 rounded-xl bg-white/90 hover:bg-pink-50 text-pink-700 border border-pink-200/80 text-xs font-semibold shadow-2xs transition"
                                  >
                                    {pick('Show less', 'ย่อรายการ')}
                                  </button>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      {/* Completed Tasks Section */}
                      {completedTasks.length > 0 && (
                        <div>
                          <div className="flex items-center justify-between mb-3 px-1 gap-2">
                            <button
                              type="button"
                              data-sound="switch"
                              onClick={() => setIsCompletedExpanded((prev) => !prev)}
                              className="text-sm sm:text-base md:text-lg font-extrabold text-purple-950 flex items-center gap-2 group text-left"
                              aria-expanded={isCompletedExpanded}
                            >
                              <CheckCircle2 className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-emerald-600 shrink-0" />
                              <span>{t.tasks.completedTasks}</span>
                              <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-white/85 text-purple-900 border border-purple-200/90 shadow-2xs">
                                {completedTasks.length}
                              </span>
                              <ChevronDown
                                className={`w-4 h-4 text-purple-700 transition-transform duration-200 ${
                                  isCompletedExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            </button>

                            {isCompletedExpanded && completedTasks.length > COMPLETED_LIST_BATCH_SIZE && (
                              <span className="text-[11px] sm:text-xs font-bold text-purple-900/80 whitespace-nowrap">
                                {pick(
                                  `Showing ${Math.min(visibleCompletedCount, completedTasks.length)} of ${completedTasks.length}`,
                                  `แสดง ${Math.min(visibleCompletedCount, completedTasks.length)} จาก ${completedTasks.length}`
                                )}
                              </span>
                            )}
                          </div>

                          <SmoothCollapse isOpen={isCompletedExpanded} durationMs={240}>
                            <div className="space-y-2.5 sm:space-y-3">
                              {visibleCompletedTasks.map((task) => (
                                <TaskItem
                                  key={task.id}
                                  task={task}
                                  matchedCategory={categoryMap.get(task.category)}
                                  onToggleCompletion={handleToggleCompletion}
                                  onToggleStar={handleToggleStar}
                                  onToggleSubtask={handleToggleTaskSubtask}
                                  onUpdateSubtaskDueDate={handleUpdateTaskSubtaskDueDate}
                                  onEdit={handleEditTask}
                                  onDuplicate={handleDuplicateTask}
                                  onDelete={handleDeleteTask}
                                  isToggling={togglingTaskId === task.id}
                                />
                              ))}
                            </div>

                            {completedTasks.length > COMPLETED_LIST_BATCH_SIZE && (
                              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                                {visibleCompletedCount < completedTasks.length ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setVisibleCompletedCount(
                                          (prev) => prev + COMPLETED_LIST_BATCH_SIZE
                                        )
                                      }
                                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-purple-50 text-purple-800 border border-purple-200/90 text-xs sm:text-sm font-bold shadow-2xs transition"
                                    >
                                      <span>
                                        {pick(
                                          `Show ${Math.min(COMPLETED_LIST_BATCH_SIZE, completedTasks.length - visibleCompletedCount)} more`,
                                          `แสดงเพิ่มอีก ${Math.min(COMPLETED_LIST_BATCH_SIZE, completedTasks.length - visibleCompletedCount)} งาน`
                                        )}
                                      </span>
                                      <span className="text-purple-500 font-semibold">
                                        ({completedTasks.length - visibleCompletedCount} {t.common.left})
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setVisibleCompletedCount(completedTasks.length)
                                      }
                                      className="inline-flex items-center px-3.5 py-2 rounded-xl bg-purple-50/90 hover:bg-purple-100 text-purple-700 border border-purple-200/80 text-xs sm:text-sm font-semibold transition"
                                    >
                                      {pick(`Show all (${completedTasks.length})`, `แสดงทั้งหมด (${completedTasks.length})`)}
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setVisibleCompletedCount(COMPLETED_LIST_BATCH_SIZE)
                                    }
                                    className="inline-flex items-center px-3.5 py-1.5 rounded-xl bg-white/90 hover:bg-purple-50 text-purple-700 border border-purple-200/80 text-xs font-semibold shadow-2xs transition"
                                  >
                                    {pick('Show less', 'ย่อรายการ')}
                                  </button>
                                )}
                              </div>
                            )}
                          </SmoothCollapse>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* RIGHT COLUMN: Sticky Deadline Focus Sidebar (Mounted only on Desktop lg+) */}
                {isDesktop && (
                  <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-20">
                    <TaskDeadlineFocusSidebar
                      tasks={visibleTasks}
                      categories={categories}
                      categoryFilter={categoryFilter}
                      onCategoryFilterChange={setCategoryFilter}
                      onOpenCalendar={() => setIsCalendarModalOpen(true)}
                      onAddTaskForDate={handleAddTaskForDate}
                      onToggleCompletion={handleToggleCompletion}
                      onEditTask={handleEditTask}
                    />
                  </aside>
                )}
              </div>
            )}
          </>
        )}
        {/* Isolated Add & Edit Task Form Modals (prevents keystroke re-renders across the task list) */}
        <TaskFormModal
          isOpen={isAddModalOpen}
          mode="add"
          initialDueDate={addModalInitialDueDate}
          categories={categories}
          presets={sortedPresets}
          activePresetId={activePresetId}
          onClose={handleCloseAddModal}
          onSubmit={handleCreateTaskSubmit}
        />
        <TaskFormModal
          isOpen={Boolean(editingTask)}
          mode="edit"
          initialTask={editingTask}
          categories={categories}
          presets={sortedPresets}
          activePresetId={activePresetId}
          onClose={handleCloseEditModal}
          onSubmit={handleSaveEditSubmit}
        />

        {/* Delete Confirmation Modal */}
        <ConfirmDialog
          isOpen={Boolean(deletingTaskId)}
          title={t.tasks.deleteTaskTitle}
          description={t.tasks.deleteTaskDesc}
          confirmLabel={t.common.delete}
          tone="danger"
          onCancel={handleCancelDelete}
          onConfirm={handleConfirmDelete}
        />

        {/* Categories Modal */}
        <CategoriesModal
          isOpen={isCategoriesModalOpen}
          onClose={() => setIsCategoriesModalOpen(false)}
          onCategoriesUpdated={loadCategories}
        />
        <TaskCalendarModal
          isOpen={isCalendarModalOpen}
          onClose={() => setIsCalendarModalOpen(false)}
          visibleTasks={visibleTasks}
          allTasks={tasks}
          categories={categories}
          activePresetName={activePreset?.name}
          hasMultiplePresets={presets.length > 1}
          onToggleTaskCompletion={handleToggleCompletion}
          onToggleSubtask={handleToggleTaskSubtask}
          onEditTask={handleEditTask}
          onDeleteTask={handleDeleteTaskDirect}
          onDeleteSubtask={handleDeleteSubtaskDirect}
          onAddTaskForDate={handleAddTaskForDate}
          onMoveTaskDate={handleMoveTaskDate}
          onDuplicateTaskToDate={handleDuplicateTaskToDate}
          onMoveSubtaskDate={handleMoveSubtaskDate}
          onDuplicateSubtaskToDate={handleDuplicateSubtaskToDate}
          togglingTaskId={togglingTaskId}
        />
        <ManageTaskPresetsModal
          isOpen={isManagePresetsOpen}
          presets={sortedPresets}
          tasks={tasks}
          activePresetId={activePresetId}
          onClose={() => setIsManagePresetsOpen(false)}
          onActivate={handleActivatePreset}
          onCreate={handleCreatePreset}
          onUpdate={handleUpdatePreset}
          onDelete={handleDeletePreset}
          onReorder={handleReorderPresets}
        />
      </div>
    </div>
  );
}
