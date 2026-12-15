import React, { useCallback, useMemo, useEffect, useRef, useState } from 'react';
import {
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  startOfDay,
  isBefore,
  isAfter,
  subWeeks,
  getYear,
} from 'date-fns';
import { MousePointerClick } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { MONTH_SHORT_BY_LANG, WEEKDAY_SHORT_BY_LANG, formatWeekdayDayMonthYear } from '@/i18n';

interface ContributionHeatmapProps {
  startDate: Date;
  completedDates: string[];
  scheduledDays: number[]; // 0 for Sunday, 6 for Saturday
  targetValue?: number;
  targetUnit?: string;
  dailyProgress?: Record<string, number>;
  dailyTargets?: Record<string, number>;
  notScheduledDates?: string[];
  highlightToday?: boolean;
  onCellClick?: (dateStr: string) => void;
}

interface HoveredDayInfo {
  dateLabel: string;
  statusLabel: string;
  badgeClass: string;
  editable: boolean;
}

interface PrecomputedCell {
  dayStr: string;
  isFuture: boolean;
  isPast: boolean;
  cellClass: string;
  ariaLabel: string;
  info: HoveredDayInfo;
}

interface HeatmapGridProps {
  scrollRef: React.RefObject<HTMLDivElement>;
  weeksData: PrecomputedCell[][];
  monthLabels: Array<string | null>;
  weekdayShort: readonly string[];
  onHoverDay: (info: HoveredDayInfo) => void;
  onLeaveGrid: () => void;
  onCellClick?: (dateStr: string) => void;
}

/**
 * Memoized pure grid sub-component so hovering individual cells NEVER re-renders
 * the 200-365 DOM cells or recalculates date formatting.
 */
const HeatmapGrid = React.memo(function HeatmapGrid({
  scrollRef,
  weeksData,
  monthLabels,
  weekdayShort,
  onHoverDay,
  onLeaveGrid,
  onCellClick,
}: HeatmapGridProps) {
  return (
    <div
      ref={scrollRef}
      onMouseLeave={onLeaveGrid}
      className="flex w-full overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-purple-200 scrollbar-track-transparent"
    >
      <div className="flex flex-col min-w-max mx-auto pl-1 pr-3 pt-1 pb-1">
        {/* Month Labels */}
        <div className="flex h-5 mb-1">
          <div className="w-7 sm:w-8 flex-shrink-0" />
          <div className="inline-flex gap-1">
            {weeksData.map((_, i) => (
              <div key={i} className="w-3 sm:w-3.5 relative">
                {monthLabels[i] && (
                  <span className="absolute bottom-0 left-0 text-[10px] sm:text-[11px] text-slate-500 font-semibold whitespace-nowrap">
                    {monthLabels[i]}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex">
          {/* Day of Week Labels */}
          <div className="w-7 sm:w-8 flex-shrink-0 flex flex-col gap-1 pr-2 text-[9px] sm:text-[10px] text-slate-400 font-semibold">
            <span className="h-3 sm:h-3.5 leading-none flex items-center">{weekdayShort[0]}</span>
            <span className="h-3 sm:h-3.5 leading-none flex items-center opacity-0">{weekdayShort[1]}</span>
            <span className="h-3 sm:h-3.5 leading-none flex items-center">{weekdayShort[2]}</span>
            <span className="h-3 sm:h-3.5 leading-none flex items-center opacity-0">{weekdayShort[3]}</span>
            <span className="h-3 sm:h-3.5 leading-none flex items-center">{weekdayShort[4]}</span>
            <span className="h-3 sm:h-3.5 leading-none flex items-center opacity-0">{weekdayShort[5]}</span>
            <span className="h-3 sm:h-3.5 leading-none flex items-center">{weekdayShort[6]}</span>
          </div>

          {/* Heatmap Grid */}
          <div className="inline-flex gap-1">
            {weeksData.map((week, weekIndex) => (
              <div key={weekIndex} className="flex flex-col gap-1">
                {week.map((cell, dayIndex) => {
                  if (cell.isFuture) {
                    return (
                      <div
                        key={dayIndex}
                        className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-[3px] opacity-0 pointer-events-none"
                      />
                    );
                  }

                  return cell.isPast ? (
                    <button
                      key={dayIndex}
                      type="button"
                      className={cell.cellClass}
                      aria-label={cell.ariaLabel}
                      onMouseEnter={() => onHoverDay(cell.info)}
                      onFocus={() => onHoverDay(cell.info)}
                      onClick={() => onCellClick?.(cell.dayStr)}
                    />
                  ) : (
                    <div
                      key={dayIndex}
                      className={cell.cellClass}
                      onMouseEnter={() => onHoverDay(cell.info)}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

export const ContributionHeatmap: React.FC<ContributionHeatmapProps> = React.memo(
  ({
    startDate,
    completedDates,
    scheduledDays,
    targetValue,
    targetUnit,
    dailyProgress,
    dailyTargets,
    notScheduledDates,
    highlightToday = true,
    onCellClick,
  }) => {
    const { lang, t } = useLanguage();
    const weekdayShort = WEEKDAY_SHORT_BY_LANG[lang];
    const scrollRef = useRef<HTMLDivElement>(null);

    const today = useMemo(() => startOfDay(new Date()), []);
    const todayTime = today.getTime();
    const trackingStart = useMemo(() => {
      let earliest = startOfDay(startDate);
      for (const dateStr of completedDates) {
        if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
          const [y, m, d] = dateStr.split('-').map(Number);
          const candidate = startOfDay(new Date(y, m - 1, d));
          if (!isNaN(candidate.getTime()) && isBefore(candidate, earliest)) {
            earliest = candidate;
          }
        }
      }
      return earliest;
    }, [startDate, completedDates]);
    const trackingStartTime = trackingStart.getTime();
    const currentYear = getYear(today);
    const startYear = getYear(trackingStart);

    const [selectedYear, setSelectedYear] = useState<number>(currentYear);
    const [hoveredDay, setHoveredDay] = useState<HoveredDayInfo | null>(null);

    const handleLeaveGrid = useCallback(() => {
      setHoveredDay(null);
    }, []);

    const completedSet = useMemo(() => new Set(completedDates), [completedDates]);
    const notScheduledSet = useMemo(() => new Set(notScheduledDates || []), [notScheduledDates]);
    const scheduledSet = useMemo(() => new Set(scheduledDays), [scheduledDays]);

    const availableYears = useMemo(() => {
      const years = [];
      for (let y = currentYear; y >= startYear; y--) {
        years.push(y);
      }
      return years;
    }, [currentYear, startYear]);

    const weeks = useMemo(() => {
      let gridStart: Date;
      let gridEnd: Date;

      if (selectedYear === currentYear) {
        const yearStart = new Date(currentYear, 0, 1);
        const baseStart = isAfter(trackingStart, yearStart) ? trackingStart : yearStart;
        const minStart = subWeeks(today, 16);
        const actualStart = isBefore(baseStart, minStart) ? baseStart : minStart;

        gridStart = startOfWeek(actualStart, { weekStartsOn: 0 });
        gridEnd = endOfWeek(today, { weekStartsOn: 0 });
      } else {
        gridStart = startOfWeek(new Date(selectedYear, 0, 1), { weekStartsOn: 0 });
        gridEnd = endOfWeek(new Date(selectedYear, 11, 31), { weekStartsOn: 0 });
      }

      const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

      const weeksArray: Date[][] = [];
      let currentWeek: Date[] = [];

      days.forEach((day) => {
        currentWeek.push(day);
        if (currentWeek.length === 7) {
          weeksArray.push(currentWeek);
          currentWeek = [];
        }
      });

      return weeksArray;
    }, [selectedYear, currentYear, todayTime, trackingStartTime]);

    const monthLabels = useMemo(() => {
      const labels: Array<string | null> = new Array(weeks.length).fill(null);
      let lastLabelIndex = -99;
      let prevMonth = -1;

      for (let i = 0; i < weeks.length; i++) {
        const week = weeks[i];
        const anchorDay =
          i === 0
            ? week.find((d) => d.getTime() >= trackingStartTime) || week[3]
            : week[3];
        const month = anchorDay.getMonth();

        if (month !== prevMonth) {
          const label = MONTH_SHORT_BY_LANG[lang][month];
          if (i - lastLabelIndex >= 2) {
            labels[i] = label;
            lastLabelIndex = i;
          } else if (i + 1 < weeks.length && weeks[i + 1][3].getMonth() === month) {
            labels[i + 1] = label;
            lastLabelIndex = i + 1;
          }
          prevMonth = month;
        }
      }
      return labels;
    }, [weeks, trackingStartTime, lang]);

    // Precompute every cell's strings & classes once per data change (zero work on hover!)
    const weeksData = useMemo<PrecomputedCell[][]>(() => {
      return weeks.map((week) =>
        week.map((day) => {
          const dayStr = format(day, 'yyyy-MM-dd');
          const dayTime = day.getTime();
          const isFuture = selectedYear === currentYear && dayTime > todayTime;

          if (isFuture) {
            return {
              dayStr,
              isFuture: true,
              isPast: false,
              cellClass: '',
              ariaLabel: '',
              info: { dateLabel: '', statusLabel: '', badgeClass: '', editable: false },
            };
          }

          const isCompleted = completedSet.has(dayStr);
          const isExplicitlyNotScheduled = notScheduledSet.has(dayStr);
          const isScheduled = !isExplicitlyNotScheduled && scheduledSet.has(day.getDay());
          const isBeforeStart = dayTime < trackingStartTime;
          const isPast = dayTime < todayTime;
          const isToday = dayTime === todayTime;

          const loggedVal = dailyProgress?.[dayStr];
          const dayTarget = dailyTargets?.[dayStr] ?? targetValue;
          const hasPartialProgress =
            !isCompleted &&
            dayTarget !== undefined &&
            dayTarget > 0 &&
            loggedVal !== undefined &&
            loggedVal > 0 &&
            loggedVal < dayTarget;
          const partialPercent = hasPartialProgress
            ? Math.round((loggedVal! / dayTarget!) * 100)
            : 0;

          let cellClass =
            'w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-[3px] transition-transform duration-150 ';
          let statusLabel = '';
          let badgeClass = '';

          if (isCompleted) {
            cellClass +=
              'bg-gradient-to-tr from-purple-600 to-fuchsia-400 shadow-2xs shadow-purple-500/20 ';
            statusLabel = t.analytics.statusCompleted;
            badgeClass = 'bg-purple-100 text-purple-800';
          } else if (hasPartialProgress) {
            cellClass +=
              'bg-gradient-to-tr from-amber-400 to-purple-400 border border-purple-300/60 ';
            statusLabel = `${t.analytics.partial} (${loggedVal}/${dayTarget}${
              targetUnit ? ` ${targetUnit}` : ''
            } • ${partialPercent}%)`;
            badgeClass = 'bg-amber-100 text-amber-800';
          } else if (isBeforeStart || isExplicitlyNotScheduled || !isScheduled) {
            cellClass += 'bg-transparent border border-dashed border-slate-300 ';
            statusLabel = t.analytics.statusNotScheduled;
            badgeClass = 'bg-slate-100 text-slate-600';
          } else if (isPast) {
            cellClass += 'bg-rose-50/90 border border-rose-200 ';
            statusLabel = t.analytics.missed;
            badgeClass = 'bg-rose-100 text-rose-700';
          } else {
            cellClass += 'bg-slate-100 border border-slate-300 ';
            statusLabel = t.analytics.todayInProgress;
            badgeClass = 'bg-amber-100 text-amber-900';
          }

          if (isToday && highlightToday) {
            cellClass += 'ring-2 ring-amber-400 ring-offset-1 ';
          }
          if (isPast) {
            cellClass +=
              'cursor-pointer hover:ring-2 hover:ring-purple-500 hover:scale-125 hover:z-10 ';
          }

          const dateLabel = formatWeekdayDayMonthYear(day, lang);
          return {
            dayStr,
            isFuture: false,
            isPast,
            cellClass,
            ariaLabel: `${dateLabel}: ${statusLabel}`,
            info: {
              dateLabel,
              statusLabel,
              badgeClass,
              editable: isPast,
            },
          };
        })
      );
    }, [
      weeks,
      selectedYear,
      currentYear,
      todayTime,
      trackingStartTime,
      completedSet,
      notScheduledSet,
      scheduledSet,
      dailyProgress,
      dailyTargets,
      targetValue,
      targetUnit,
      highlightToday,
      lang,
      t,
    ]);

    useEffect(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
      }
    }, [weeks]);

    return (
      <div className="w-full space-y-2.5">
        {/* Instant Live Readout Bar + Year Switcher */}
        <div className="flex flex-nowrap items-center justify-between gap-2 rounded-xl bg-white/85 border border-purple-100/90 px-2.5 sm:px-3 py-1.5 min-h-[34px]">
          {hoveredDay ? (
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs min-w-0">
              <span className="font-bold text-slate-800 truncate">{hoveredDay.dateLabel}</span>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0 ${hoveredDay.badgeClass}`}
              >
                {hoveredDay.statusLabel}
              </span>
              {hoveredDay.editable && (
                <span className="text-[10px] text-purple-600 font-semibold hidden md:inline whitespace-nowrap shrink-0">
                  • {t.analytics.clickToEdit}
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium min-w-0">
              <MousePointerClick className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span className="sm:hidden truncate">{t.analytics.tapPastDays}</span>
              <span className="hidden sm:inline truncate">{t.analytics.hoverToInspect}</span>
            </div>
          )}

          {availableYears.length > 0 && (
            <div className="flex items-center gap-1 shrink-0">
              {availableYears.map((year) => (
                <button
                  key={year}
                  type="button"
                  data-sound="switch"
                  onClick={() => setSelectedYear(year)}
                  className={`px-2.5 py-0.5 text-[11px] sm:text-xs font-bold rounded-lg transition-all whitespace-nowrap ${
                    selectedYear === year
                      ? 'bg-purple-600 text-white shadow-xs shadow-purple-500/20'
                      : 'bg-slate-100 text-slate-600 hover:bg-purple-50 hover:text-purple-700'
                  }`}
                >
                  {year}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Memoized Scrollable Heatmap Grid */}
        <HeatmapGrid
          scrollRef={scrollRef}
          weeksData={weeksData}
          monthLabels={monthLabels}
          weekdayShort={weekdayShort}
          onHoverDay={setHoveredDay}
          onLeaveGrid={handleLeaveGrid}
          onCellClick={onCellClick}
        />

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 pt-0.5 text-[9.5px] sm:text-[11px] text-slate-500 font-semibold">
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-[3px] bg-transparent border border-dashed border-slate-300" />
            <span>{t.analytics.off}</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-[3px] bg-slate-100 border border-slate-300 ring-1 ring-amber-400" />
            <span>{t.analytics.today}</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-[3px] bg-gradient-to-tr from-amber-400 to-purple-400 border border-purple-300/60" />
            <span>{t.analytics.partial}</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-[3px] bg-rose-50/90 border border-rose-200" />
            <span>{t.analytics.missed}</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-[3px] bg-gradient-to-tr from-purple-600 to-fuchsia-400 shadow-2xs" />
            <span>{t.common.done}</span>
          </div>
        </div>
      </div>
    );
  }
);
