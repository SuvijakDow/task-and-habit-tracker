import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock,
  FolderKanban,
  Layers,
  ListChecks,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { Category, Task, TaskPreset } from '@/types';
import { DEFAULT_PRESET_COLOR } from '@/constants/defaults';
import { WEEKDAY_STYLES } from '@/constants/calendar';
import { hexToRgba } from '@/utils/colorUtils';
import { getDeadlineStatus } from '@/utils/dateUtils';
import { computeTaskAnalytics } from '@/utils/taskStats';
import { useLanguage } from '@/context/LanguageContext';
import { WEEKDAY_SHORT_BY_LANG, formatDayMonth, formatShortDueDateLocalized } from '@/i18n';

interface TasksAnalyticsViewProps {
  tasks: Task[];
  categories: Category[];
  presets: TaskPreset[];
  selectedPresetId: string; // 'all' or preset id
  onSelectPreset: (presetId: string) => void;
}

export const TasksAnalyticsView: React.FC<TasksAnalyticsViewProps> = React.memo(
  function TasksAnalyticsView({
    tasks,
    categories,
    presets,
    selectedPresetId,
    onSelectPreset,
  }) {
    const { lang, t, pick } = useLanguage();
    const weekdayShort = WEEKDAY_SHORT_BY_LANG[lang];
    const [isPresetOpen, setIsPresetOpen] = useState(false);
    const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);
    const [hoveredHealthKey, setHoveredHealthKey] = useState<string | null>(null);
    const [selectedCategoryKey, setSelectedCategoryKey] = useState<string | null>(null);
    const [showAllUrgent, setShowAllUrgent] = useState(false);
    const [expandedRadarIds, setExpandedRadarIds] = useState<Set<string>>(() => new Set());

    useEffect(() => {
      setSelectedCategoryKey(null);
      setShowAllUrgent(false);
    }, [selectedPresetId]);

    useEffect(() => {
      if (!isPresetOpen) return;
      const handleClickOutside = (e: MouseEvent) => {
        if (!(e.target as HTMLElement).closest('.task-analytics-period-dropdown')) {
          setIsPresetOpen(false);
        }
      };
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setIsPresetOpen(false);
      };
      document.addEventListener('click', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('click', handleClickOutside);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }, [isPresetOpen]);

    const sortedPresets = useMemo(
      () =>
        [...presets].sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
        ),
      [presets]
    );

    const analytics = useMemo(
      () => computeTaskAnalytics(tasks, categories),
      [tasks, categories]
    );

    const { summary, categoryBreakdown, upcoming7Days, urgentTasks } = analytics;

    const selectedPreset = presets.find((p) => p.id === selectedPresetId);
    const activePresetObj = presets.find((p) => p.isActive) || presets[0];
    const periodLabel =
      selectedPresetId === 'all'
        ? t.tasks.allPeriods
        : selectedPreset?.name || presets[0]?.name || 'General';
    const periodColor =
      selectedPresetId === 'all'
        ? '#9333EA'
        : selectedPreset?.color || DEFAULT_PRESET_COLOR;

    const maxDailyLoad = useMemo(
      () => Math.max(1, ...upcoming7Days.map((d) => d.totalCount)),
      [upcoming7Days]
    );

    const totalNext7DaysCount = useMemo(
      () => upcoming7Days.reduce((acc, d) => acc + d.totalCount, 0),
      [upcoming7Days]
    );

    const activeDay = hoveredDayIdx !== null ? upcoming7Days[hoveredDayIdx] : null;

    // Donut SVG calculations
    const donutRadius = 40;
    const donutCirc = 2 * Math.PI * donutRadius;
    const donutOffset = donutCirc - (summary.completionRate / 100) * donutCirc;

    // Health bar segments
    const healthSegments = useMemo(() => {
      const total = Math.max(1, summary.totalTasks);
      const laterAndUnscheduled = summary.dueLaterCount + summary.noDeadlineCount;
      return [
        {
          key: 'completed',
          label: t.analytics.completed,
          count: summary.completedTasks,
          pct: Math.round((summary.completedTasks / total) * 100),
          rawPct: (summary.completedTasks / total) * 100,
          barClass: 'bg-emerald-500',
          pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          emptyPillClass: 'bg-slate-50/70 text-slate-400 border-slate-200/70',
          dotClass: 'bg-emerald-500',
        },
        {
          key: 'today',
          label: t.calendar.dueToday,
          count: summary.dueTodayCount,
          pct: Math.round((summary.dueTodayCount / total) * 100),
          rawPct: (summary.dueTodayCount / total) * 100,
          barClass: 'bg-amber-400',
          pillClass: 'bg-amber-50 text-amber-800 border-amber-200',
          emptyPillClass: 'bg-slate-50/70 text-slate-400 border-slate-200/70',
          dotClass: 'bg-amber-400',
        },
        {
          key: 'week',
          label: pick('Next 7d', 'ใน 7 วัน'),
          count: summary.dueNext7DaysCount,
          pct: Math.round((summary.dueNext7DaysCount / total) * 100),
          rawPct: (summary.dueNext7DaysCount / total) * 100,
          barClass: 'bg-purple-500',
          pillClass: 'bg-purple-50 text-purple-700 border-purple-200',
          emptyPillClass: 'bg-slate-50/70 text-slate-400 border-slate-200/70',
          dotClass: 'bg-purple-500',
        },
        {
          key: 'later',
          label: pick('Later / Flexible', 'ภายหลัง / ไม่ระบุ'),
          count: laterAndUnscheduled,
          pct: Math.round((laterAndUnscheduled / total) * 100),
          rawPct: (laterAndUnscheduled / total) * 100,
          barClass: 'bg-slate-400',
          pillClass: 'bg-slate-50 text-slate-700 border-slate-200',
          emptyPillClass: 'bg-slate-50/70 text-slate-400 border-slate-200/70',
          dotClass: 'bg-slate-400',
        },
        {
          key: 'overdue',
          label: t.analytics.overdue,
          count: summary.overdueCount,
          pct: Math.round((summary.overdueCount / total) * 100),
          rawPct: (summary.overdueCount / total) * 100,
          barClass: 'bg-rose-500',
          pillClass: 'bg-rose-50 text-rose-700 border-rose-200',
          emptyPillClass: 'bg-slate-50/70 text-slate-400 border-slate-200/70',
          dotClass: 'bg-rose-500',
        },
      ];
    }, [summary, t, pick]);

    const activeHealthSeg = hoveredHealthKey
      ? healthSegments.find((s) => s.key === hoveredHealthKey) || null
      : null;

    const selectedCategoryObj = selectedCategoryKey
      ? categoryBreakdown.find((c) => c.key === selectedCategoryKey) || null
      : null;

    const filteredUrgentTasks = useMemo(() => {
      if (!selectedCategoryKey) return urgentTasks;
      return urgentTasks.filter((item) => item.categoryKey === selectedCategoryKey);
    }, [urgentTasks, selectedCategoryKey]);

    const visibleUrgentTasks = showAllUrgent
      ? filteredUrgentTasks
      : filteredUrgentTasks.slice(0, 6);

    const hasOverdueInRadar = useMemo(
      () => filteredUrgentTasks.some((i) => i.daysFromToday !== null && i.daysFromToday < 0),
      [filteredUrgentTasks]
    );
    const hasDueSoonInRadar = useMemo(
      () => filteredUrgentTasks.some((i) => i.daysFromToday !== null && i.daysFromToday <= 3),
      [filteredUrgentTasks]
    );

    const toggleRadarTitle = (taskId: string) => {
      setExpandedRadarIds((prev) => {
        const next = new Set(prev);
        if (next.has(taskId)) next.delete(taskId);
        else next.add(taskId);
        return next;
      });
    };

    return (
      <div className="space-y-4 sm:space-y-5">
        {/* Streamlined Control Bar (relative z-20 prevents Period dropdown from clipping behind cards below) */}
        <div className="relative z-20 glass-card p-2 sm:p-2.5 rounded-2xl border border-purple-200/70 bg-white/95 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            {/* Period Selector */}
            <div className="relative task-analytics-period-dropdown min-w-0 flex-1 sm:flex-initial sm:min-w-[180px]">
              <button
                type="button"
                data-sound="switch"
                onClick={() => setIsPresetOpen((prev) => !prev)}
                aria-expanded={isPresetOpen}
                className="flex h-9 w-full items-center justify-between rounded-xl bg-purple-50/80 hover:bg-purple-100/80 px-3 text-xs sm:text-sm font-semibold text-slate-800 transition-colors focus:outline-none"
              >
                <div className="flex items-center gap-2 truncate">
                  <Layers className="h-3.5 w-3.5 text-purple-600 shrink-0" />
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: periodColor }}
                  />
                  <span className="font-bold text-slate-900 truncate">{periodLabel}</span>
                </div>
                <ChevronDown
                  className={`ml-1.5 h-3.5 w-3.5 text-purple-500 shrink-0 transition-transform duration-200 ${
                    isPresetOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isPresetOpen && (
                <div className="modal-enter absolute left-0 top-full z-[120] mt-1.5 w-60 max-h-64 overflow-y-auto rounded-2xl border border-purple-200 bg-white py-1.5 shadow-[0_16px_36px_rgba(88,28,135,0.22)]">
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t.tasks.selectPeriod}
                  </div>
                  <button
                    type="button"
                    data-sound="switch"
                    onClick={() => {
                      onSelectPreset('all');
                      setIsPresetOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs sm:text-sm transition-colors hover:bg-purple-50 ${
                      selectedPresetId === 'all'
                        ? 'bg-purple-50 font-bold text-purple-900'
                        : 'text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-2.5 h-2.5 rounded-full bg-purple-600 shrink-0" />
                      <span className="truncate">{t.tasks.allPeriods}</span>
                    </div>
                  </button>
                  {sortedPresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      data-sound="switch"
                      onClick={() => {
                        onSelectPreset(preset.id);
                        setIsPresetOpen(false);
                      }}
                      className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs sm:text-sm transition-colors hover:bg-purple-50 ${
                        selectedPresetId === preset.id
                          ? 'bg-purple-50 font-bold text-purple-900'
                          : 'text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: preset.color || DEFAULT_PRESET_COLOR }}
                        />
                        <span className="truncate">{preset.name}</span>
                      </div>
                      {preset.isActive && (
                        <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 shrink-0">
                          {t.common.active}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Quick All <-> Active Period Switcher (never duplicates "All Periods" label) */}
            {presets.length > 1 && (
              <button
                type="button"
                data-sound="switch"
                onClick={() => {
                  if (selectedPresetId === 'all') {
                    if (activePresetObj) onSelectPreset(activePresetObj.id);
                  } else {
                    onSelectPreset('all');
                  }
                }}
                className={`h-9 px-3 rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0 ${
                  selectedPresetId === 'all'
                    ? 'bg-purple-600 text-white hover:bg-purple-700 shadow-2xs'
                    : 'bg-purple-50/80 text-purple-700 hover:bg-purple-100'
                }`}
              >
                {selectedPresetId === 'all'
                  ? pick('Active Period', 'Period ปัจจุบัน')
                  : t.analytics.compareAll}
              </button>
            )}
          </div>

          <div className="text-xs font-semibold text-slate-500 px-1 flex items-center flex-wrap gap-x-2 gap-y-0.5">
            <span>
              <strong className="text-slate-800">{summary.totalTasks}</strong> {pick('tasks', 'งาน')}
            </span>
            <span className="text-purple-200">•</span>
            <span>
              <strong className="text-slate-800">{categoryBreakdown.length}</strong> {pick('categories', 'หมวดหมู่')}
            </span>
            {summary.subtasksTotal > 0 && (
              <>
                <span className="text-purple-200">•</span>
                <span>
                  <strong className="text-purple-700">
                    {summary.subtasksCompleted}/{summary.subtasksTotal}
                  </strong>{' '}
                  {pick('subtasks', 'งานย่อย')}
                </span>
              </>
            )}
          </div>
        </div>

        {summary.totalTasks === 0 ? (
          <div className="glass-card p-10 text-center rounded-2xl border border-purple-200/75 bg-white/95">
            <ListChecks className="w-10 h-10 text-purple-300 mx-auto mb-2.5" />
            <h3 className="text-base font-extrabold text-slate-800">{t.tasks.noTasksInPeriod}</h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {pick('Create tasks or switch to All Periods to view your task analytics.', 'สร้างงานหรือสลับไปดู ทุก Period เพื่อดูสถิติงานของคุณ')}
            </p>
          </div>
        ) : (
          <>
            {/* Top Executive Bento Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4">
              {/* 1. Completion Mastery Donut */}
              <div className="lg:col-span-4 glass-card p-4 sm:p-5 rounded-2xl border border-purple-200/75 bg-white/95 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span className="truncate">{t.analytics.completionMastery}</span>
                    </h2>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
                      {pick(
                        `Overview across ${summary.totalTasks} tasks`,
                        `ภาพรวมจากทั้งหมด ${summary.totalTasks} งาน`
                      )}
                    </p>
                  </div>
                  {summary.starredPendingCount > 0 && (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                      {pick(`${summary.starredPendingCount} pinned`, `ติดดาว ${summary.starredPendingCount}`)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4 my-auto py-1">
                  <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96">
                      <circle
                        cx="48"
                        cy="48"
                        r={donutRadius}
                        fill="none"
                        stroke="var(--ring-track, #f3e8ff)"
                        strokeWidth="10"
                      />
                      {summary.completionRate > 0 && (
                        <circle
                          cx="48"
                          cy="48"
                          r={donutRadius}
                          fill="none"
                          stroke={summary.completionRate >= 80 ? '#10b981' : '#8b5cf6'}
                          strokeWidth="10"
                          strokeLinecap="round"
                          strokeDasharray={donutCirc}
                          strokeDashoffset={donutOffset}
                          className="transition-all duration-500"
                        />
                      )}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-xl sm:text-2xl font-black text-slate-900 leading-none">
                        {summary.completionRate}%
                      </span>
                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mt-1">
                        {t.common.done}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 space-y-2 min-w-0">
                    <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-emerald-50/80 border border-emerald-200/70">
                      <span className="text-xs font-bold text-emerald-800">{t.analytics.completed}</span>
                      <span className="text-sm font-black text-emerald-700">
                        {summary.completedTasks}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-purple-50/80 border border-purple-200/70">
                      <span className="text-xs font-bold text-purple-800">{t.analytics.pending}</span>
                      <span className="text-sm font-black text-purple-700">
                        {summary.pendingTasks}
                      </span>
                    </div>
                  </div>
                </div>

                {summary.subtasksTotal > 0 ? (
                  <div className="pt-2 border-t border-purple-100/80 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-600">{pick('Subtask Progress', 'ความคืบหน้างานย่อย')}</span>
                      <span className="text-purple-700">
                        {summary.subtasksCompleted}/{summary.subtasksTotal} ({summary.subtaskCompletionRate}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-purple-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-purple-600 to-pink-500 transition-all duration-500"
                        style={{ width: `${summary.subtaskCompletionRate}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-purple-100/80 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                    <span>{pick('Completion target', 'เป้าหมายทั้งหมด')}</span>
                    <span className="font-bold text-slate-700">
                      {summary.completedTasks}/{summary.totalTasks} {pick('tasks', 'งาน')}
                    </span>
                  </div>
                )}
              </div>

              {/* 2. Deadline Health Distribution */}
              <div
                className="lg:col-span-4 glass-card p-4 sm:p-5 rounded-2xl border border-purple-200/75 bg-white/95 flex flex-col justify-between gap-3"
                onMouseLeave={() => setHoveredHealthKey(null)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-purple-600 shrink-0" />
                      <span className="truncate">{t.analytics.deadlineHealth}</span>
                    </h2>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
                      {pick(
                        `Distribution of ${summary.totalTasks} tasks by urgency`,
                        `สัดส่วนความเร่งด่วนจากทั้งหมด ${summary.totalTasks} งาน`
                      )}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-lg border text-[10.5px] font-bold whitespace-nowrap ${
                      activeHealthSeg
                        ? 'bg-purple-50 border-purple-200 text-purple-800'
                        : summary.overdueCount > 0
                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    }`}
                  >
                    {activeHealthSeg
                      ? `${activeHealthSeg.count} (${activeHealthSeg.pct}%)`
                      : summary.overdueCount > 0
                      ? pick(`${summary.overdueCount} overdue`, `เลยกำหนด ${summary.overdueCount}`)
                      : pick('On track', 'ไม่มีงานเลยกำหนด')}
                  </span>
                </div>

                {/* Stacked Bar */}
                <div className="w-full h-3.5 rounded-full bg-purple-100/70 overflow-hidden flex gap-0.5 p-0.5 border border-purple-200/50">
                  {healthSegments.map(
                    (seg) =>
                      seg.count > 0 && (
                        <button
                          key={seg.key}
                          type="button"
                          data-sound="none"
                          onMouseEnter={() => setHoveredHealthKey(seg.key)}
                          onFocus={() => setHoveredHealthKey(seg.key)}
                          onClick={() =>
                            setHoveredHealthKey((prev) => (prev === seg.key ? null : seg.key))
                          }
                          className={`h-full first:rounded-l-full last:rounded-r-full transition-all duration-300 focus:outline-none ${seg.barClass} ${
                            hoveredHealthKey && hoveredHealthKey !== seg.key ? 'opacity-45' : ''
                          }`}
                          style={{ width: `${Math.max(4, seg.rawPct)}%` }}
                          title={`${seg.label}: ${seg.count} (${seg.pct}%)`}
                          aria-label={`${seg.label}: ${seg.count} (${seg.pct}%)`}
                        />
                      )
                  )}
                </div>

                {/* Breakdown Pills (zero-count items softly dimmed so real data stands out immediately) */}
                <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                  {healthSegments.map((seg) => {
                    const isZero = seg.count === 0;
                    const isFocused = hoveredHealthKey === seg.key;
                    return (
                      <button
                        key={seg.key}
                        type="button"
                        data-sound="none"
                        onMouseEnter={() => setHoveredHealthKey(seg.key)}
                        onClick={() =>
                          setHoveredHealthKey((prev) => (prev === seg.key ? null : seg.key))
                        }
                        className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-1.5 text-left transition focus:outline-none ${
                          isZero ? seg.emptyPillClass : seg.pillClass
                        } ${seg.key === 'overdue' ? 'col-span-2' : ''} ${
                          isFocused ? 'ring-2 ring-purple-400/50' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              isZero ? 'bg-slate-300' : seg.dotClass
                            }`}
                          />
                          <span className="text-[11px] font-bold truncate">{seg.label}</span>
                        </div>
                        <span className="text-xs font-black shrink-0">{seg.count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Next 7 Days Workload */}
              <div className="lg:col-span-4 glass-card p-4 sm:p-5 rounded-2xl border border-purple-200/75 bg-white/95 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                      <CalendarClock className="w-4 h-4 text-pink-500 shrink-0" />
                      <span className="truncate">{t.analytics.next7DaysLoad}</span>
                    </h2>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
                      {pick('Smart workload matching Calendar', 'ปริมาณงานสอดคล้องกับหน้าปฏิทิน')}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-lg border text-[10.5px] font-bold whitespace-nowrap ${
                      activeDay
                        ? 'bg-purple-50 border-purple-200 text-purple-900'
                        : totalNext7DaysCount === 0
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-purple-50 border-purple-200/80 text-purple-800'
                    }`}
                  >
                    {activeDay ? (
                      <>
                        {activeDay.isToday ? t.common.today : formatDayMonth(activeDay.dateStr, lang)}:{' '}
                        <span className="text-purple-700">
                          {pick(`${activeDay.pendingCount} due`, `ค้าง ${activeDay.pendingCount}`)}
                        </span>
                        {activeDay.completedCount > 0 && (
                          <span className="text-emerald-600">
                            {' '}· {pick(`${activeDay.completedCount} done`, `เสร็จ ${activeDay.completedCount}`)}
                          </span>
                        )}
                      </>
                    ) : totalNext7DaysCount === 0 ? (
                      pick('Clear week', '7 วันนี้ว่าง')
                    ) : (
                      pick(`${totalNext7DaysCount} items`, `รวม ${totalNext7DaysCount} งาน`)
                    )}
                  </span>
                </div>

                <div
                  className="relative grid grid-cols-7 gap-1 sm:gap-1.5 items-end h-28 sm:h-32 pt-1 select-none"
                  onMouseLeave={() => setHoveredDayIdx(null)}
                >
                  {totalNext7DaysCount === 0 && (
                    <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-4 flex justify-center z-10">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 border border-emerald-200/90 text-emerald-700 text-[10.5px] font-bold shadow-2xs">
                        <Sparkles className="w-3 h-3 text-emerald-500 shrink-0" />
                        <span>{pick('No deadlines in the next 7 days', '7 วันข้างหน้ายังไม่มีกำหนดส่ง')}</span>
                      </span>
                    </div>
                  )}

                  {upcoming7Days.map((day, idx) => {
                    const style = WEEKDAY_STYLES[day.dayOfWeek];
                    const isHovered = hoveredDayIdx === idx;
                    const totalHeightPct =
                      day.totalCount > 0 ? Math.max(16, (day.totalCount / maxDailyLoad) * 100) : 0;
                    const pendingRatio =
                      day.totalCount > 0 ? (day.pendingCount / day.totalCount) * 100 : 0;

                    return (
                      <button
                        key={day.dateStr}
                        type="button"
                        data-sound="none"
                        onMouseEnter={() => setHoveredDayIdx(idx)}
                        onFocus={() => setHoveredDayIdx(idx)}
                        onClick={() => setHoveredDayIdx((prev) => (prev === idx ? null : idx))}
                        className="h-full flex flex-col items-center justify-end gap-1 focus:outline-none"
                        aria-label={`${day.shortDate}: ${day.pendingCount} pending, ${day.completedCount} completed`}
                      >
                        <span
                          className={`text-[10px] font-black leading-none ${
                            day.pendingCount >= 4
                              ? 'text-rose-600'
                              : day.pendingCount > 0
                              ? 'text-purple-700'
                              : day.completedCount > 0
                              ? 'text-emerald-600'
                              : 'text-slate-300'
                          }`}
                        >
                          {day.totalCount > 0 ? day.totalCount : '·'}
                        </span>

                        <div
                          className={`w-full max-w-[26px] flex-1 bg-slate-100/85 rounded-lg p-0.5 flex items-end overflow-hidden border transition-all ${
                            day.isToday
                              ? 'border-amber-400 ring-1 ring-amber-300/70'
                              : isHovered
                              ? 'border-purple-400'
                              : 'border-slate-200/70'
                          }`}
                        >
                          {day.totalCount > 0 && (
                            <div
                              className="w-full rounded-md overflow-hidden flex flex-col justify-end transition-all duration-300"
                              style={{ height: `${totalHeightPct}%` }}
                            >
                              {day.pendingCount > 0 && (
                                <div
                                  className={`w-full ${
                                    day.isToday
                                      ? 'bg-gradient-to-t from-amber-500 to-amber-300'
                                      : day.pendingCount >= 4
                                      ? 'bg-gradient-to-t from-rose-500 to-pink-400'
                                      : 'bg-gradient-to-t from-purple-600 to-fuchsia-400'
                                  }`}
                                  style={{ height: `${pendingRatio}%` }}
                                />
                              )}
                              {day.completedCount > 0 && (
                                <div
                                  className="w-full bg-emerald-400"
                                  style={{ height: `${100 - pendingRatio}%` }}
                                />
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col items-center leading-none gap-0.5 w-full">
                          <span
                            className={`w-full text-center py-0.5 rounded-md border text-[9px] font-extrabold whitespace-nowrap ${style.pill}`}
                          >
                            {weekdayShort[day.dayOfWeek]}
                          </span>
                          <span
                            className={`text-[9px] font-bold ${
                              day.isToday ? 'text-amber-600 font-black' : 'text-slate-400'
                            }`}
                          >
                            {day.dayNumber}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Bento Row: Category Breakdown + Priority Radar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-start">
              {/* 4. Category Breakdown (click a category to cross-filter Priority Radar) */}
              <div className="lg:col-span-7 glass-card p-4 sm:p-5 rounded-2xl border border-purple-200/75 bg-white/95 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                      <FolderKanban className="w-4 h-4 text-purple-600 shrink-0" />
                      <span className="truncate">{t.analytics.categoryBreakdown}</span>
                    </h2>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
                      {pick(
                        'Progress per category · tap to filter radar',
                        'ความคืบหน้าแยกตามหมวดหมู่ · แตะเพื่อกรองเรดาร์งานสำคัญ'
                      )}
                    </p>
                  </div>
                  {selectedCategoryObj && (
                    <button
                      type="button"
                      data-sound="switch"
                      onClick={() => setSelectedCategoryKey(null)}
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-800 text-[10.5px] font-bold transition whitespace-nowrap"
                    >
                      <X className="w-3 h-3" />
                      <span>{t.common.all}</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {categoryBreakdown.map((cat) => {
                    const isSelected = selectedCategoryKey === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        data-sound="switch"
                        onClick={() =>
                          setSelectedCategoryKey((prev) => (prev === cat.key ? null : cat.key))
                        }
                        className={`w-full text-left p-2.5 sm:p-3 rounded-xl border transition space-y-2 focus:outline-none ${
                          isSelected
                            ? 'bg-purple-50/70 border-purple-400 ring-2 ring-purple-300/40'
                            : 'bg-slate-50/75 border-purple-100/80 hover:border-purple-300/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                            <span
                              className="px-2 py-0.5 rounded-md text-xs font-extrabold border truncate"
                              style={{
                                backgroundColor: hexToRgba(cat.color, 0.22),
                                borderColor: hexToRgba(cat.color, 0.55),
                                color: cat.textColor,
                              }}
                            >
                              {cat.name}
                            </span>
                            {cat.overdue > 0 && (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200 whitespace-nowrap">
                                {pick(`${cat.overdue} overdue`, `เลยกำหนด ${cat.overdue}`)}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-xs font-bold shrink-0">
                            <span className="text-slate-500 whitespace-nowrap">
                              {cat.completed}/{cat.total} {t.common.done}
                            </span>
                            <span className="text-purple-700 font-black w-9 text-right">
                              {cat.rate}%
                            </span>
                          </div>
                        </div>

                        {/* Crisp high-contrast progress bar track visible at 0% in both Light & Dark */}
                        <div className="w-full h-2.5 rounded-full bg-purple-100/80 border border-purple-200/50 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${cat.rate}%`,
                              backgroundColor: cat.color,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Priority & Deadline Radar */}
              <div className="lg:col-span-5 glass-card p-4 sm:p-5 rounded-2xl border border-purple-200/75 bg-white/95 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 ${
                          hasOverdueInRadar
                            ? 'text-rose-500'
                            : hasDueSoonInRadar
                            ? 'text-amber-500'
                            : 'text-purple-500'
                        }`}
                      />
                      <span className="truncate">{t.analytics.priorityRadar}</span>
                    </h2>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
                      {selectedCategoryObj
                        ? pick(
                            `Filtered by ${selectedCategoryObj.name}`,
                            `กรองเฉพาะหมวด ${selectedCategoryObj.name}`
                          )
                        : pick('Overdue, due soon, and pinned tasks', 'งานเลยกำหนด ใกล้ครบกำหนด และติดดาว')}
                    </p>
                  </div>
                  {filteredUrgentTasks.length > 0 && (
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-lg border text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap ${
                        hasOverdueInRadar
                          ? 'bg-rose-50 border-rose-200 text-rose-700'
                          : hasDueSoonInRadar
                          ? 'bg-amber-50 border-amber-200 text-amber-800'
                          : 'bg-purple-50 border-purple-200 text-purple-700'
                      }`}
                    >
                      {pick(
                        `${filteredUrgentTasks.length} ${filteredUrgentTasks.length === 1 ? 'item' : 'items'}`,
                        `${filteredUrgentTasks.length} รายการสำคัญ`
                      )}
                    </span>
                  )}
                </div>

                {filteredUrgentTasks.length === 0 ? (
                  <div className="flex-1 min-h-[150px] rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex flex-col items-center justify-center text-center p-5">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-2">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-extrabold text-emerald-900">
                      {selectedCategoryObj
                        ? pick('No priority items here', 'ไม่มีงานสำคัญในหมวดนี้')
                        : t.tasks.allCaughtUp}
                    </p>
                    <p className="text-xs text-emerald-700 mt-0.5">
                      {selectedCategoryObj
                        ? pick(
                            `All tasks in ${selectedCategoryObj.name} are comfortably on schedule.`,
                            `งานในหมวด ${selectedCategoryObj.name} ยังไม่มีรายการเร่งด่วนหรือติดดาว`
                          )
                        : t.tasks.noUrgentTasks}
                    </p>
                    {selectedCategoryObj && (
                      <button
                        type="button"
                        data-sound="switch"
                        onClick={() => setSelectedCategoryKey(null)}
                        className="mt-2.5 px-3 py-1 rounded-lg bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition"
                      >
                        {pick('Show all categories', 'ดูทุกหมวดหมู่')}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {visibleUrgentTasks.map((item) => {
                      const deadlineBadge = getDeadlineStatus(item.effectiveDueDate, lang);
                      const isExpanded = expandedRadarIds.has(item.task.id);
                      const isOverdue = item.daysFromToday !== null && item.daysFromToday < 0;
                      const isToday = item.daysFromToday === 0;
                      const accentBarColor = isOverdue
                        ? '#f43f5e'
                        : isToday
                        ? '#f59e0b'
                        : item.categoryColor;

                      return (
                        <div
                          key={item.task.id}
                          onClick={() => toggleRadarTitle(item.task.id)}
                          className="relative overflow-hidden pl-3.5 pr-2.5 py-2.5 sm:pl-4 sm:pr-3 sm:py-3 rounded-xl bg-white border border-purple-100/90 hover:border-purple-300/80 shadow-2xs transition space-y-1.5 cursor-pointer"
                          title={item.task.title}
                        >
                          {/* Subtle Left Urgency / Category Accent Bar */}
                          <div
                            className="absolute left-0 top-0 bottom-0 w-1"
                            style={{ backgroundColor: accentBarColor }}
                          />

                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-1.5 min-w-0">
                              {item.task.isStarred && (
                                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0 mt-0.5" />
                              )}
                              <p
                                className={`text-xs sm:text-sm font-extrabold text-slate-900 leading-snug ${
                                  isExpanded ? 'whitespace-normal break-words' : 'truncate'
                                }`}
                              >
                                {item.task.title}
                              </p>
                            </div>

                            {deadlineBadge && (
                              <span
                                className={`shrink-0 px-2 py-0.5 rounded-md border text-[10px] font-extrabold whitespace-nowrap ${deadlineBadge.className}`}
                              >
                                {deadlineBadge.shortText}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className="px-1.5 py-0.5 rounded-md text-[10px] font-bold border"
                              style={{
                                backgroundColor: hexToRgba(item.categoryColor, 0.2),
                                borderColor: hexToRgba(item.categoryColor, 0.5),
                                color: item.categoryTextColor,
                              }}
                            >
                              {item.categoryName}
                            </span>

                            {item.effectiveDueDate && (
                              <span className="text-[10px] font-semibold text-slate-500">
                                {formatShortDueDateLocalized(item.effectiveDueDate, lang)}
                              </span>
                            )}

                            {item.totalSubtasks > 0 && (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200/70">
                                {item.completedSubtasks}/{item.totalSubtasks} {pick('steps', 'ขั้น')}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {filteredUrgentTasks.length > 6 && (
                      <button
                        type="button"
                        data-sound="switch"
                        onClick={() => setShowAllUrgent((prev) => !prev)}
                        className="w-full py-1.5 rounded-xl bg-purple-50/80 hover:bg-purple-100/80 text-purple-700 text-xs font-bold transition"
                      >
                        {showAllUrgent
                          ? pick('Show fewer', 'ย่อรายการ')
                          : pick(
                              `Show ${filteredUrgentTasks.length - 6} more`,
                              `ดูเพิ่มเติมอีก ${filteredUrgentTasks.length - 6} รายการ`
                            )}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    );
  }
);
