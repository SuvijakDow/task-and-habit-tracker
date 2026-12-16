import { Category, Task } from '@/types';
import { WEEKDAY_SHORT_LABELS } from '@/constants/calendar';
import { buildCategoryMap, resolveCategoryDisplay } from '@/utils/categoryUtils';
import { formatToDateString, toLocalDate } from '@/utils/dateUtils';
import {
  getDaysFromToday,
  getEffectiveTaskDueDate,
  sortIncompleteTasks,
} from '@/utils/taskUtils';

export interface TaskAnalyticsSummary {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  completionRate: number;
  overdueCount: number;
  dueTodayCount: number;
  dueNext7DaysCount: number;
  dueLaterCount: number;
  noDeadlineCount: number;
  starredPendingCount: number;
  subtasksTotal: number;
  subtasksCompleted: number;
  subtaskCompletionRate: number;
}

export interface CategoryBreakdownItem {
  key: string;
  name: string;
  color: string;
  textColor: string;
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  rate: number;
}

export interface UpcomingDayLoad {
  dateStr: string;
  dayLabel: string;
  shortDate: string;
  dayNumber: number;
  dayOfWeek: number;
  isToday: boolean;
  pendingCount: number;
  completedCount: number;
  totalCount: number;
}

export interface UrgentTaskItem {
  task: Task;
  effectiveDueDate: Date | string | null;
  daysFromToday: number | null;
  categoryKey: string;
  categoryName: string;
  categoryColor: string;
  categoryTextColor: string;
  completedSubtasks: number;
  totalSubtasks: number;
}

export interface TaskAnalyticsResult {
  summary: TaskAnalyticsSummary;
  categoryBreakdown: CategoryBreakdownItem[];
  upcoming7Days: UpcomingDayLoad[];
  urgentTasks: UrgentTaskItem[];
}

const getTaskDateKey = (date: Date | string | null | undefined): string | null => {
  if (!date) return null;
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
    return date.trim();
  }
  const local = toLocalDate(date);
  return local ? formatToDateString(local) : null;
};

export const computeTaskAnalytics = (
  tasks: Task[],
  categories: Category[]
): TaskAnalyticsResult => {
  const categoryMap = buildCategoryMap(categories);

  let completedTasks = 0;
  let pendingTasks = 0;
  let overdueCount = 0;
  let dueTodayCount = 0;
  let dueNext7DaysCount = 0;
  let dueLaterCount = 0;
  let noDeadlineCount = 0;
  let starredPendingCount = 0;
  let subtasksTotal = 0;
  let subtasksCompleted = 0;

  const categoryBuckets = new Map<string, CategoryBreakdownItem>();

  // Prepare next 7 days workload buckets (Today -> Today + 6)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcomingMap = new Map<string, UpcomingDayLoad>();
  const upcoming7Days: UpcomingDayLoad[] = [];

  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const dateStr = formatToDateString(d);
    const dayOfWeek = d.getDay();
    const bucket: UpcomingDayLoad = {
      dateStr,
      dayLabel: WEEKDAY_SHORT_LABELS[dayOfWeek],
      shortDate: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      dayNumber: d.getDate(),
      dayOfWeek,
      isToday: i === 0,
      pendingCount: 0,
      completedCount: 0,
      totalCount: 0,
    };
    upcoming7Days.push(bucket);
    upcomingMap.set(dateStr, bucket);
  }

  const urgentCandidates: Task[] = [];

  for (const task of tasks) {
    const matchedCategory = categoryMap.get(task.category);
    const { categoryName, categoryColor, categoryTextColor } = resolveCategoryDisplay(
      matchedCategory,
      task.category
    );
    const catKey = matchedCategory?.id || categoryName;

    let catBucket = categoryBuckets.get(catKey);
    if (!catBucket) {
      catBucket = {
        key: catKey,
        name: categoryName,
        color: categoryColor,
        textColor: categoryTextColor,
        total: 0,
        completed: 0,
        pending: 0,
        overdue: 0,
        rate: 0,
      };
      categoryBuckets.set(catKey, catBucket);
    }
    catBucket.total++;

    const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
    if (subtasks.length > 0) {
      subtasksTotal += subtasks.length;
      for (const st of subtasks) {
        if (st.isCompleted) subtasksCompleted++;
      }
    }

    // Smart Adaptive workload placement (matches Deadline Calendar):
    // If task has subtasks, each subtask counts on its own dueDate (or inherits parent dueDate);
    // otherwise parent task counts on its dueDate.
    const parentDateKey = getTaskDateKey(task.dueDate);
    if (subtasks.length > 0) {
      for (const st of subtasks) {
        const stKey = getTaskDateKey(st.dueDate) || parentDateKey;
        if (!stKey) continue;
        const dayBucket = upcomingMap.get(stKey);
        if (dayBucket) {
          dayBucket.totalCount++;
          if (st.isCompleted || task.isCompleted) {
            dayBucket.completedCount++;
          } else {
            dayBucket.pendingCount++;
          }
        }
      }
    } else if (parentDateKey) {
      const dayBucket = upcomingMap.get(parentDateKey);
      if (dayBucket) {
        dayBucket.totalCount++;
        if (task.isCompleted) {
          dayBucket.completedCount++;
        } else {
          dayBucket.pendingCount++;
        }
      }
    }

    if (task.isCompleted) {
      completedTasks++;
      catBucket.completed++;
    } else {
      pendingTasks++;
      catBucket.pending++;
      if (task.isStarred) starredPendingCount++;

      const effectiveDue = getEffectiveTaskDueDate(task);
      const diffDays = getDaysFromToday(effectiveDue);

      if (diffDays === null) {
        noDeadlineCount++;
      } else if (diffDays < 0) {
        overdueCount++;
        catBucket.overdue++;
        urgentCandidates.push(task);
      } else if (diffDays === 0) {
        dueTodayCount++;
        urgentCandidates.push(task);
      } else if (diffDays <= 7) {
        dueNext7DaysCount++;
        if (diffDays <= 3 || task.isStarred) {
          urgentCandidates.push(task);
        }
      } else {
        dueLaterCount++;
        if (task.isStarred) {
          urgentCandidates.push(task);
        }
      }
    }
  }

  const totalTasks = tasks.length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const subtaskCompletionRate =
    subtasksTotal > 0 ? Math.round((subtasksCompleted / subtasksTotal) * 100) : 0;

  const categoryBreakdown = Array.from(categoryBuckets.values())
    .map((item) => ({
      ...item,
      rate: item.total > 0 ? Math.round((item.completed / item.total) * 100) : 0,
    }))
    .sort((a, b) => {
      if (b.pending !== a.pending) return b.pending - a.pending;
      if (b.total !== a.total) return b.total - a.total;
      return a.name.localeCompare(b.name);
    });

  const urgentTasks: UrgentTaskItem[] = urgentCandidates
    .sort(sortIncompleteTasks)
    .map((task) => {
      const matchedCategory = categoryMap.get(task.category);
      const { categoryName, categoryColor, categoryTextColor } = resolveCategoryDisplay(
        matchedCategory,
        task.category
      );
      const categoryKey = matchedCategory?.id || categoryName;
      const effectiveDueDate = getEffectiveTaskDueDate(task);
      const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
      return {
        task,
        effectiveDueDate,
        daysFromToday: getDaysFromToday(effectiveDueDate),
        categoryKey,
        categoryName,
        categoryColor,
        categoryTextColor,
        completedSubtasks: subtasks.filter((st) => st.isCompleted).length,
        totalSubtasks: subtasks.length,
      };
    });

  return {
    summary: {
      totalTasks,
      completedTasks,
      pendingTasks,
      completionRate,
      overdueCount,
      dueTodayCount,
      dueNext7DaysCount,
      dueLaterCount,
      noDeadlineCount,
      starredPendingCount,
      subtasksTotal,
      subtasksCompleted,
      subtaskCompletionRate,
    },
    categoryBreakdown,
    upcoming7Days,
    urgentTasks,
  };
};
