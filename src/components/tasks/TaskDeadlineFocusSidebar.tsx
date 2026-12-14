import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  FolderKanban,
  Plus,
  Sparkles,
  Star,
} from 'lucide-react';
import { Category, Task } from '@/types';
import { WEEKDAY_STYLES } from '@/constants/calendar';
import { hexToRgba } from '@/utils/colorUtils';
import { formatToDateString, getDeadlineStatus, toLocalDate } from '@/utils/dateUtils';
import { computeTaskAnalytics } from '@/utils/taskStats';
import { useLanguage } from '@/context/LanguageContext';
import { WEEKDAY_SHORT_BY_LANG, formatDayMonth } from '@/i18n';

interface TaskDeadlineFocusSidebarProps {
  tasks: Task[];
  categories: Category[];
  categoryFilter: string;
  onCategoryFilterChange: (categoryId: string) => void;
  onOpenCalendar: () => void;
  onAddTaskForDate: (dateStr: string) => void;
  onToggleCompletion: (taskId: string, currentStatus: boolean) => void;
  onEditTask: (task: Task) => void;
}

const getDateKey = (date: Date | string | null | undefined): string | null => {
  if (!date) return null;
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) return date.trim();
  const local = toLocalDate(date);
  return local ? formatToDateString(local) : null;
};

export const TaskDeadlineFocusSidebar: React.FC<TaskDeadlineFocusSidebarProps> = React.memo(
  function TaskDeadlineFocusSidebar({
    tasks,
    categories,
    categoryFilter,
    onCategoryFilterChange,
    onOpenCalendar,
    onAddTaskForDate,
    onToggleCompletion,
    onEditTask,
  }) {
    const { lang, t, pick } = useLanguage();
    const [selectedDayStr, setSelectedDayStr] = useState<string | null>(null);

    const analytics = useMemo(() => computeTaskAnalytics(tasks, categories), [tasks, categories]);
    const { summary, upcoming7Days, urgentTasks, categoryBreakdown } = analytics;

    const selectedDayObj = useMemo(
      () => (selectedDayStr ? upcoming7Days.find((d) => d.dateStr === selectedDayStr) || null : null),
      [selectedDayStr, upcoming7Days]
    );

    const selectedDayTasks = useMemo(() => {
      if (!selectedDayStr) return [];
      return tasks.filter((task) => {
        if (getDateKey(task.dueDate) === selectedDayStr) return true;
        return Boolean(
          Array.isArray(task.subtasks) &&
            task.subtasks.some((st) => getDateKey(st.dueDate) === selectedDayStr)
        );
      });
    }, [tasks, selectedDayStr]);

    const pendingCategories = useMemo(
      () => categoryBreakdown.filter((c) => c.pending > 0),
      [categoryBreakdown]
    );

    return (
      <div className="space-y-4">
        {/* Main Deadline Focus Card */}
        <div className="glass-card rounded-2xl border border-purple-200/80 bg-white/95 p-4 shadow-sm space-y-3.5">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 border border-purple-200/80 flex items-center justify-center shrink-0">
                <CalendarDays className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900 truncate">
                  {t.tasks.focusSidebarTitle}
                </h3>
                <p className="text-[11px] text-slate-500 font-medium truncate">
                  {t.tasks.focusSidebarSub}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenCalendar}
              className="px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200/80 text-[11px] font-bold transition shrink-0"
            >
              {t.tasks.calendar}
            </button>
          </div>

          {/* 7-Day Interactive Mini-Radar */}
          <div className="grid grid-cols-7 gap-1 bg-purple-50/55 p-1.5 rounded-xl border border-purple-100/90">
            {upcoming7Days.map((day) => {
              const style = WEEKDAY_STYLES[day.dayOfWeek];
              const isSelected = selectedDayStr === day.dateStr;
              const isAllDone = day.totalCount > 0 && day.pendingCount === 0;

              return (
                <button
                  key={day.dateStr}
                  type="button"
                  data-sound="switch"
                  onClick={() =>
                    setSelectedDayStr((prev) => (prev === day.dateStr ? null : day.dateStr))
                  }
                  title={`${day.shortDate}: ${day.pendingCount} pending, ${day.completedCount} done`}
                  className={`py-1.5 px-0.5 rounded-lg border transition-all flex flex-col items-center gap-1 focus:outline-none ${
                    isSelected
                      ? `${style.pill} ring-2 ring-purple-500/45 scale-[1.03]`
                      : day.isToday
                      ? 'bg-amber-50/90 border-amber-300/90 hover:bg-amber-50'
                      : 'bg-white/90 hover:bg-white border-purple-100/80'
                  }`}
                >
                  <span
                    className={`text-[9.5px] font-extrabold leading-none ${
                      isSelected ? '' : style.label
                    }`}
                  >
                    {WEEKDAY_SHORT_BY_LANG[lang][day.dayOfWeek]}
                  </span>
                  <span
                    className={`text-xs font-black leading-none ${
                      isSelected
                        ? ''
                        : day.isToday
                        ? 'text-amber-700'
                        : 'text-slate-800'
                    }`}
                  >
                    {day.dayNumber}
                  </span>

                  <span className="h-4 flex items-center justify-center">
                    {day.pendingCount > 0 ? (
                      <span
                        className={`min-w-[16px] px-1 py-0.5 rounded-full text-[9px] font-black leading-none text-white ${
                          day.isToday
                            ? 'bg-amber-500'
                            : day.pendingCount >= 4
                            ? 'bg-rose-500'
                            : 'bg-purple-600'
                        }`}
                      >
                        {day.pendingCount}
                      </span>
                    ) : isAllDone ? (
                      <span className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-300 font-bold">·</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Day Preview OR Urgent Focus List */}
          {selectedDayObj ? (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-purple-950">
                  {selectedDayObj.isToday
                    ? t.common.today
                    : formatDayMonth(selectedDayObj.dateStr, lang)}{' '}
                  ({selectedDayTasks.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAddTaskForDate(selectedDayObj.dateStr)}
                    className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-pink-500 hover:bg-pink-600 text-white text-[10.5px] font-bold transition"
                  >
                    <Plus className="w-3 h-3 stroke-[2.5]" />
                    <span>{t.common.add}</span>
                  </button>
                  <button
                    type="button"
                    data-sound="switch"
                    onClick={() => setSelectedDayStr(null)}
                    className="text-[10.5px] font-bold text-slate-400 hover:text-purple-700"
                  >
                    {pick('Back', 'กลับ')}
                  </button>
                </div>
              </div>

              {selectedDayTasks.length === 0 ? (
                <div className="p-4 rounded-xl bg-emerald-50/60 border border-dashed border-emerald-200 text-center">
                  <p className="text-xs font-bold text-emerald-800">
                    {pick('Clear day!', 'วันนี้ว่างเลย!')}
                  </p>
                  <p className="text-[10.5px] text-emerald-600 mt-0.5">
                    {t.tasks.noDueTasksOnDay}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-0.5">
                  {selectedDayTasks.map((t) => (
                    <div
                      key={t.id}
                      className={`p-2 rounded-xl border flex items-center gap-2 transition ${
                        t.isCompleted
                          ? 'bg-emerald-50/45 border-emerald-200/75 opacity-75'
                          : 'bg-white border-purple-100/90 hover:border-purple-300'
                      }`}
                    >
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={t.isCompleted}
                        onClick={() => onToggleCompletion(t.id, t.isCompleted)}
                        className={`w-4.5 h-4.5 rounded-md border-2 flex items-center justify-center shrink-0 transition ${
                          t.isCompleted
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'bg-purple-50 border-purple-300 text-transparent hover:border-purple-500'
                        }`}
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditTask(t)}
                        className={`flex-1 min-w-0 text-left text-xs font-bold truncate hover:text-purple-700 ${
                          t.isCompleted ? 'line-through text-slate-400' : 'text-slate-800'
                        }`}
                      >
                        {t.title}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                  <AlertTriangle
                    className={`w-3.5 h-3.5 ${
                      summary.overdueCount > 0 ? 'text-rose-500' : 'text-amber-500'
                    }`}
                  />
                  <span>{t.tasks.upNextUrgent}</span>
                </span>
                {summary.overdueCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[10px] font-extrabold">
                    {pick(`${summary.overdueCount} overdue`, `เลยกำหนด ${summary.overdueCount}`)}
                  </span>
                )}
              </div>

              {urgentTasks.length === 0 ? (
                <div className="p-4 rounded-xl bg-emerald-50/65 border border-emerald-200/80 text-center">
                  <Sparkles className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
                  <p className="text-xs font-extrabold text-emerald-900">{t.tasks.allCaughtUp}</p>
                  <p className="text-[10.5px] text-emerald-700 mt-0.5">{t.tasks.noUrgentTasks}</p>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[270px] overflow-y-auto pr-0.5">
                  {urgentTasks.slice(0, 5).map((item) => {
                    const status = getDeadlineStatus(item.effectiveDueDate, lang);
                    return (
                      <div
                        key={item.task.id}
                        className="p-2 rounded-xl bg-white border border-purple-100/90 hover:border-purple-300 transition flex items-center gap-2"
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={item.task.isCompleted}
                          onClick={() => onToggleCompletion(item.task.id, item.task.isCompleted)}
                          className="w-4.5 h-4.5 rounded-md border-2 bg-purple-50 border-purple-300 text-transparent hover:border-purple-500 flex items-center justify-center shrink-0 transition"
                          aria-label={`Complete ${item.task.title}`}
                        >
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditTask(item.task)}
                          className="flex-1 min-w-0 text-left group"
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            {item.task.isStarred && (
                              <Star className="w-3 h-3 fill-amber-400 text-amber-500 shrink-0" />
                            )}
                            <span className="text-xs font-bold text-slate-800 group-hover:text-purple-700 truncate">
                              {item.task.title}
                            </span>
                          </div>
                        </button>

                        {status && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md border text-[9.5px] font-extrabold whitespace-nowrap shrink-0 ${status.className}`}
                          >
                            {status.shortText}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Category Quick-Filter Card */}
        {pendingCategories.length > 0 && (
          <div className="glass-card rounded-2xl border border-purple-200/80 bg-white/95 p-4 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <FolderKanban className="w-3.5 h-3.5 text-purple-600" />
                <span>{t.tasks.pendingByCategory}</span>
              </h3>
              {categoryFilter !== 'all' && (
                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => onCategoryFilterChange('all')}
                  className="text-[10.5px] font-bold text-purple-600 hover:underline"
                >
                  {t.common.all}
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {pendingCategories.map((cat) => {
                const isSelected = categoryFilter === cat.key || categoryFilter === cat.name;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    data-sound="switch"
                    onClick={() => onCategoryFilterChange(isSelected ? 'all' : cat.key)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition ${
                      isSelected
                        ? 'ring-2 ring-purple-500/45 shadow-2xs scale-[1.02]'
                        : 'hover:brightness-95'
                    }`}
                    style={{
                      backgroundColor: hexToRgba(cat.color, isSelected ? 0.35 : 0.18),
                      borderColor: hexToRgba(cat.color, isSelected ? 0.8 : 0.45),
                      color: cat.textColor,
                    }}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="truncate max-w-[110px]">{cat.name}</span>
                    <span className="px-1 py-0.5 rounded-md bg-white/75 text-[10px] font-black leading-none">
                      {cat.pending}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }
);
