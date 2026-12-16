import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  History,
  Minus,
  RefreshCw,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { DailyHabit, HabitSet, getHabitSetIds } from '@/types';
import { ALL_WEEKDAYS, DEFAULT_PRESET_COLOR } from '@/constants/defaults';
import { getHabitColorHex, hexToRgba } from '@/utils/colorUtils';
import {
  computeHabitMetrics,
  getPast7DaysStatus,
  HabitComputedMetrics,
} from '@/utils/habitStats';
import { ContributionHeatmap } from '@/components/habits/ContributionHeatmap';
import { useLanguage } from '@/context/LanguageContext';
import { WEEKDAY_SHORT_BY_LANG, formatDayMonthYear, formatScheduledDaysLocalized } from '@/i18n';

interface HabitAnalyticsCardProps {
  habit: DailyHabit;
  habits: DailyHabit[];
  habitSets: HabitSet[];
  metrics?: HabitComputedMetrics;
  showRoutineBadge?: boolean;
  forceFullSpan?: boolean;
  isFullHeatmapOpen?: boolean;
  onToggleFullHeatmap?: (habitId: string) => void;
  onRequestReset: (habit: DailyHabit) => void;
  isResetting: boolean;
  onEditHistoryDate: (habit: DailyHabit, dateString: string) => void;
}

const getConsistencyTier = (pct: number) => {
  if (pct >= 80) {
    return {
      label: 'Master',
      badgeClass:
        'bg-gradient-to-r from-amber-500 via-orange-500 to-pink-500 text-white shadow-2xs',
      ringStroke: '#ec4899',
      icon: <Award className="w-3 h-3 text-white" />,
    };
  }
  if (pct >= 50) {
    return {
      label: 'Momentum',
      badgeClass: 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-2xs',
      ringStroke: '#9333ea',
      icon: <Flame className="w-3 h-3 text-white" />,
    };
  }
  return {
    label: 'Building',
    badgeClass: 'bg-purple-100 text-purple-800 border border-purple-200/90',
    ringStroke: '#a855f7',
    icon: <Sparkles className="w-3 h-3 text-purple-600" />,
  };
};

export const HabitAnalyticsCard: React.FC<HabitAnalyticsCardProps> = React.memo(
  function HabitAnalyticsCard({
    habit,
    habits,
    habitSets,
    metrics: precomputedMetrics,
    showRoutineBadge = false,
    forceFullSpan = false,
    isFullHeatmapOpen,
    onToggleFullHeatmap,
    onRequestReset,
    isResetting,
    onEditHistoryDate,
  }) {
    const { lang, t, pick } = useLanguage();
    const weekdayShort = WEEKDAY_SHORT_BY_LANG[lang];
    const [internalShowFullHistory, setInternalShowFullHistory] = useState(false);
    const [isTitleExpanded, setIsTitleExpanded] = useState(false);
    const showFullHistory =
      isFullHeatmapOpen !== undefined ? isFullHeatmapOpen : internalShowFullHistory;

    const handleToggleHistory = () => {
      if (onToggleFullHeatmap) {
        onToggleFullHeatmap(habit.id);
      } else {
        setInternalShowFullHistory((prev) => !prev);
      }
    };

    const metrics = useMemo(
      () => precomputedMetrics ?? computeHabitMetrics(habit),
      [precomputedMetrics, habit]
    );

    const setIds = getHabitSetIds(habit);
    const matchedHabitSets = useMemo(() => {
      if (setIds.length === 0) {
        return habitSets[0] ? [habitSets[0]] : [];
      }
      return setIds
        .map((id) => habitSets.find((s) => s.id === id))
        .filter((s): s is HabitSet => Boolean(s));
    }, [setIds, habitSets]);

    const isPresetActive =
      setIds.length === 0
        ? habitSets[0]
          ? habitSets[0].isActive
          : true
        : matchedHabitSets.some((s) => s.isActive);

    const rawScheduledDays = habit.scheduledDays || [...ALL_WEEKDAYS];
    const completedDatesList = habit.completedDates || [];
    const displayScheduledDays = isPresetActive ? rawScheduledDays : [];
    const past7Days = useMemo(() => getPast7DaysStatus(completedDatesList), [completedDatesList]);

    const { streak, bestStreak, totalCompletions, consistency, totalDaysTracked, startDateObj } =
      metrics;

    const sinceDateLabel = formatDayMonthYear(startDateObj, lang);

    const todayMidnight = new Date();
    todayMidnight.setHours(0, 0, 0, 0);
    const startMidnight = new Date(startDateObj);
    startMidnight.setHours(0, 0, 0, 0);
    const daysAgoLabel = lang === 'th' ? `${totalDaysTracked} วัน` : totalDaysTracked === 1 ? '1d' : `${totalDaysTracked}d`;

    const tier = getConsistencyTier(consistency);
    const habitColor = getHabitColorHex(habit, habits);

    // SVG circular ring calculations (radius = 23)
    const radius = 23;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference - (consistency / 100) * circumference;

    return (
      <div
        data-habit-card-id={habit.id}
        className={`perf-analytics-card glass-card scroll-mt-20 p-4 sm:p-5 border border-purple-200/80 rounded-2xl transition-shadow duration-200 relative overflow-hidden bg-white/95 flex flex-col justify-between gap-3.5 shadow-sm hover:shadow-md ${
          forceFullSpan ? 'lg:col-span-2' : ''
        }`}
      >
        {/* Top Header + Clean Decluttered Meta */}
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-2 h-6 sm:w-2.5 sm:h-7 rounded-full shrink-0 shadow-2xs"
                style={{ backgroundColor: habitColor }}
              />
              <div className="min-w-0">
                <h3
                  onClick={() => setIsTitleExpanded((prev) => !prev)}
                  title={habit.title}
                  className={`text-base sm:text-lg font-extrabold text-slate-900 tracking-tight leading-snug cursor-pointer sm:cursor-default ${
                    isTitleExpanded ? 'whitespace-normal break-words' : 'truncate'
                  }`}
                >
                  {habit.title}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 ${tier.badgeClass}`}
              >
                {tier.icon}
                <span>{tier.label}</span>
              </span>

              <button
                type="button"
                onClick={() => onRequestReset(habit)}
                disabled={isResetting}
                className="p-1.5 rounded-xl bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200/75 hover:border-rose-200 transition disabled:opacity-50"
                title={t.analytics.resetDataTitle}
                aria-label={`${t.analytics.resetDataTitle} ${habit.title}`}
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Lightweight Borderless Schedule & Tracking Subtitle */}
          <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] sm:text-xs font-medium text-slate-500 pl-0.5">
            <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
              <Calendar className="w-3 h-3 text-purple-500 shrink-0" />
              <span>{formatScheduledDaysLocalized(rawScheduledDays, lang)}</span>
            </span>
            <span className="text-slate-300">•</span>
            <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
              <Clock className="w-3 h-3 text-indigo-500 shrink-0" />
              <span>
                {habit.customSchedule && Object.keys(habit.customSchedule).length > 0
                  ? t.habits.flexible
                  : `${habit.startTime}–${habit.endTime}`}
              </span>
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-slate-500 whitespace-nowrap">
              {t.analytics.since} {sinceDateLabel}{' '}
              <span className="text-purple-600 font-bold">({daysAgoLabel})</span>
            </span>
          </div>

          {/* Optional Compact Chip Row (Only Routine badge(s) in All Routines or Inactive flag) */}
          {((showRoutineBadge && matchedHabitSets.length > 0) || !isPresetActive) && (
            <div className="flex items-center gap-1.5 flex-wrap text-[10.5px] sm:text-[11px] font-semibold">
              {showRoutineBadge && matchedHabitSets.length > 0 && (
                <>
                  {matchedHabitSets.slice(0, 1).map((routine) => {
                    const routineColor = routine.color || DEFAULT_PRESET_COLOR;
                    return (
                      <span
                        key={routine.id}
                        className="px-2 py-0.5 rounded-md font-bold inline-flex items-center gap-1.5 text-slate-700 max-w-[140px]"
                        style={{
                          backgroundColor: hexToRgba(routineColor, 0.16),
                        }}
                        title={matchedHabitSets.map((r) => r.name).join(', ')}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: routineColor }}
                        />
                        <span className="truncate">{routine.name}</span>
                      </span>
                    );
                  })}
                  {matchedHabitSets.length > 1 && (
                    <span
                      className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md font-bold"
                      title={matchedHabitSets.map((r) => r.name).join(', ')}
                    >
                      +{matchedHabitSets.length - 1}
                    </span>
                  )}
                </>
              )}

              {!isPresetActive && (
                <span className="bg-amber-100/80 text-amber-800 px-2 py-0.5 rounded-md font-bold inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  {t.common.inactive}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Metrics Bento Strip: 3 Stat Pills + Circular Consistency Gauge */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex-1 grid grid-cols-3 gap-1.5 sm:gap-2 min-w-0">
            {/* Current Streak */}
            <div className="bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-pink-500/10 border border-orange-200/80 rounded-xl px-2 py-2 sm:px-3 sm:py-2.5 min-w-0">
              <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-bold text-orange-800/85">
                <span className="truncate">{t.analytics.streak}</span>
                <Flame className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-orange-500 shrink-0" />
              </div>
              <div className="mt-0.5 flex items-baseline gap-0.5 sm:gap-1 whitespace-nowrap">
                <span className="text-base sm:text-xl font-black text-orange-600 leading-tight">
                  {streak}
                </span>
                <span className="text-[10px] sm:text-xs font-bold text-orange-800/75">
                  {streak === 1 ? t.analytics.day : t.analytics.days}
                </span>
              </div>
            </div>

            {/* Best Streak */}
            <div className="bg-gradient-to-br from-amber-400/10 via-yellow-400/5 to-amber-500/10 border border-amber-200/80 rounded-xl px-2 py-2 sm:px-3 sm:py-2.5 min-w-0">
              <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-bold text-amber-900/80">
                <span className="truncate">{t.analytics.best}</span>
                <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-500 shrink-0" />
              </div>
              <div className="mt-0.5 flex items-baseline gap-0.5 sm:gap-1 whitespace-nowrap">
                <span className="text-base sm:text-xl font-black text-amber-700 leading-tight">
                  {bestStreak}
                </span>
                <span className="text-[10px] sm:text-xs font-bold text-amber-800/75">
                  {bestStreak === 1 ? t.analytics.day : t.analytics.days}
                </span>
              </div>
            </div>

            {/* Total Completions */}
            <div className="bg-gradient-to-br from-purple-500/10 via-fuchsia-500/5 to-indigo-500/10 border border-purple-200/80 rounded-xl px-2 py-2 sm:px-3 sm:py-2.5 min-w-0">
              <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-bold text-purple-900/80">
                <span className="truncate">{t.analytics.total}</span>
                <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-purple-600 shrink-0" />
              </div>
              <div className="mt-0.5 flex items-baseline gap-0.5 sm:gap-1 whitespace-nowrap">
                <span className="text-base sm:text-xl font-black text-purple-700 leading-tight">
                  {totalCompletions}
                </span>
                <span className="text-[10px] sm:text-xs font-bold text-purple-800/75">
                  {pick('done', 'ครั้ง')}
                </span>
              </div>
            </div>
          </div>

          {/* Circular Consistency Ring */}
          <div
            className="shrink-0 relative w-[56px] h-[56px] sm:w-[66px] sm:h-[66px] flex items-center justify-center"
            title={pick(`Overall Consistency: ${consistency}%`, `ความสม่ำเสมอรวม: ${consistency}%`)}
          >
            <svg className="w-full h-full -rotate-90" viewBox="0 0 56 56">
              <circle
                cx="28"
                cy="28"
                r={radius}
                fill="none"
                stroke="var(--ring-track, #f3e8ff)"
                strokeWidth="5.5"
              />
              <circle
                cx="28"
                cy="28"
                r={radius}
                fill="none"
                stroke={tier.ringStroke}
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xs sm:text-sm font-black text-slate-900 leading-none">
                {consistency}%
              </span>
              <span className="text-[8px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">
                {t.analytics.rate}
              </span>
            </div>
          </div>
        </div>

        {/* History Strip / Full Contribution Heatmap */}
        <div className="p-3 sm:p-3.5 border border-purple-100/90 rounded-xl bg-purple-50/35 space-y-2.5">
          <div className="flex justify-between items-center gap-2">
            <div className="min-w-0">
              <p className="text-slate-800 text-xs font-bold flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                <span className="truncate">{showFullHistory ? t.analytics.fullContributionHeatmap : t.analytics.last7Days}</span>
              </p>
              {!showFullHistory && (
                <p className="text-[10px] text-slate-400 font-medium mt-0.5 pl-5 truncate">
                  {pick('Tap past days to edit', 'แตะวันย้อนหลังเพื่อแก้ไข')}
                </p>
              )}
            </div>
            <button
              type="button"
              data-sound="switch"
              onClick={handleToggleHistory}
              className="shrink-0 text-[11px] font-bold text-purple-700 hover:text-purple-900 bg-purple-100/85 hover:bg-purple-200 px-2.5 py-1 rounded-lg transition whitespace-nowrap"
            >
              {showFullHistory ? t.analytics.compact7Days : t.analytics.fullHeatmap}
            </button>
          </div>

          {showFullHistory ? (
            <div className="heatmap-reveal">
              <ContributionHeatmap
                startDate={startDateObj}
                completedDates={completedDatesList}
                scheduledDays={displayScheduledDays}
                targetValue={habit.targetValue}
                targetUnit={habit.targetUnit}
                dailyProgress={habit.dailyProgress}
                dailyTargets={habit.dailyTargets}
                notScheduledDates={habit.notScheduledDates}
                highlightToday={isPresetActive && metrics.isDueToday}
                onCellClick={(dateStr) => onEditHistoryDate(habit, dateStr)}
              />
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1 pt-0.5">
              {past7Days.map((dayStatus) => {
                const [year, month, day] = dayStatus.date.split('-');
                const localDate = new Date(
                  parseInt(year, 10),
                  parseInt(month, 10) - 1,
                  parseInt(day, 10)
                );
                const dayOfWeek = localDate.getDay();

                const isBeforeTrackingStart = localDate < startMidnight;
                const isExplicitlyNotScheduled = habit.notScheduledDates?.includes(dayStatus.date);
                const isScheduled =
                  isBeforeTrackingStart || isExplicitlyNotScheduled
                    ? false
                    : displayScheduledDays.includes(dayOfWeek);

                const isPast = localDate < todayMidnight;
                const isToday = localDate.getTime() === todayMidnight.getTime();
                const showTodayHighlight = isToday && isPresetActive && isScheduled;
                const loggedVal = habit.dailyProgress?.[dayStatus.date];
                const target = habit.dailyTargets?.[dayStatus.date] ?? habit.targetValue;
                const ratio = dayStatus.completed
                  ? 1.0
                  : target && target > 0 && loggedVal && loggedVal > 0
                  ? Math.min(1.0, loggedVal / target)
                  : 0;

                let circleClass =
                  'w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-all ';
                if (isPast) {
                  circleClass +=
                    'cursor-pointer hover:scale-110 hover:ring-2 hover:ring-purple-300 ';
                }
                if (showTodayHighlight) {
                  circleClass += 'ring-2 ring-amber-400 ring-offset-1 ';
                }

                let content: React.ReactNode = null;
                let styleObj: React.CSSProperties | undefined;

                if (ratio > 0) {
                  circleClass +=
                    'bg-gradient-to-tr from-purple-600 via-fuchsia-500 to-pink-400 text-white shadow-xs border border-purple-300/60';
                  content = <CheckCircle2 className="w-4 h-4 sm:w-4.5 sm:h-4.5" />;
                  styleObj = { opacity: Math.max(0.35, ratio) };
                } else if (!isScheduled) {
                  circleClass += 'bg-white/70 border border-dashed border-slate-300 text-slate-300';
                  content = <Minus className="w-3.5 h-3.5" />;
                } else if (isPast) {
                  circleClass += 'bg-rose-50 border border-rose-200 text-rose-500';
                  content = <X className="w-3.5 h-3.5" />;
                } else {
                  circleClass += 'bg-slate-100 border border-slate-200 text-slate-400';
                }

                return (
                  <button
                    key={dayStatus.date}
                    type="button"
                    disabled={!isPast}
                    onClick={() => isPast && onEditHistoryDate(habit, dayStatus.date)}
                    title={
                      isPast
                        ? pick(`Click to edit status for ${dayStatus.date}`, `คลิกเพื่อแก้ไขสถานะวันที่ ${formatDayMonthYear(localDate, lang)}`)
                        : showTodayHighlight
                        ? t.common.today
                        : isToday
                        ? isPresetActive
                          ? t.analytics.notScheduledToday
                          : t.analytics.inactiveRoutine
                        : undefined
                    }
                    className={`flex flex-col items-center gap-1 group focus:outline-none ${
                      isPast ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-bold transition-colors ${
                        showTodayHighlight
                          ? 'text-amber-600 font-black'
                          : isPast
                          ? 'text-slate-600 group-hover:text-purple-600'
                          : 'text-slate-500'
                      }`}
                    >
                      {weekdayShort[dayOfWeek]}
                    </span>
                    <div className={circleClass} style={styleObj}>
                      {content}
                    </div>
                    <span
                      className={`text-[10px] font-bold transition-colors ${
                        showTodayHighlight
                          ? 'text-amber-600'
                          : isPast
                          ? 'text-slate-400 group-hover:text-purple-600'
                          : 'text-slate-400'
                      }`}
                    >
                      {parseInt(day, 10)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }
);
