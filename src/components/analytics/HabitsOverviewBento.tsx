import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Crown,
  Flame,
  Sparkles,
  Target,
} from 'lucide-react';
import { DailyHabit, getHabitSetIds, HabitSet } from '@/types';
import { WEEKDAY_STYLES } from '@/constants/calendar';
import { getHabitColorHex } from '@/utils/colorUtils';
import {
  calculateDailyHabitTrend,
  calculateWeekdayPerformance,
  HabitComputedMetrics,
} from '@/utils/habitStats';
import { useLanguage } from '@/context/LanguageContext';
import { WEEKDAY_SHORT_BY_LANG, formatDayMonth } from '@/i18n';

interface HabitsOverviewBentoProps {
  habits: DailyHabit[];
  allHabits: DailyHabit[];
  habitSets?: HabitSet[];
  showRoutineLabel?: boolean;
  metricsMap: Map<string, HabitComputedMetrics>;
  selectedHabitId?: string | null;
  onSelectHabit?: (habitId: string) => void;
}

export const HabitsOverviewBento: React.FC<HabitsOverviewBentoProps> = React.memo(
  function HabitsOverviewBento({
    habits,
    allHabits,
    habitSets = [],
    showRoutineLabel = false,
    metricsMap,
    selectedHabitId = null,
    onSelectHabit,
  }) {
    const { lang, t, pick } = useLanguage();
    const weekdayShort = WEEKDAY_SHORT_BY_LANG[lang];
    const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);
    const [hoveredWeekdayIdx, setHoveredWeekdayIdx] = useState<number | null>(null);

    const trend14 = useMemo(() => calculateDailyHabitTrend(habits, 14), [habits]);
    const weekdayPerf = useMemo(() => calculateWeekdayPerformance(habits, 90), [habits]);

    const trend14Avg = useMemo(() => {
      const activeDays = trend14.filter((p) => p.rate >= 0);
      if (activeDays.length === 0) return 0;
      const sum = activeDays.reduce((acc, p) => acc + p.rate, 0);
      return Math.round(sum / activeDays.length);
    }, [trend14]);

    const { bestWeekday, weakestWeekday } = useMemo(() => {
      const scheduled = weekdayPerf.filter((d) => d.rate >= 0);
      if (scheduled.length === 0) return { bestWeekday: null, weakestWeekday: null };
      const sorted = [...scheduled].sort((a, b) => b.rate - a.rate);
      const best = sorted[0];
      const weakest = sorted.length > 1 ? sorted[sorted.length - 1] : null;
      return {
        bestWeekday: best,
        weakestWeekday: weakest && weakest.dayIndex !== best.dayIndex ? weakest : null,
      };
    }, [weekdayPerf]);

    const { todayDueCount, todayCompletedScore, topPerformer, needsAttention } = useMemo(() => {
      let due = 0;
      let doneScore = 0;

      const ranked: Array<{ habit: DailyHabit; metrics: HabitComputedMetrics }> = [];

      for (const habit of habits) {
        const metrics = metricsMap.get(habit.id);
        if (!metrics) continue;
        if (metrics.isDueToday) {
          due++;
          doneScore += metrics.todayRatio;
        }
        ranked.push({ habit, metrics });
      }

      const sortedDesc = [...ranked].sort((a, b) => {
        if (b.metrics.consistency !== a.metrics.consistency) {
          return b.metrics.consistency - a.metrics.consistency;
        }
        if (b.metrics.streak !== a.metrics.streak) {
          return b.metrics.streak - a.metrics.streak;
        }
        return b.metrics.totalCompletions - a.metrics.totalCompletions;
      });

      const top = sortedDesc[0] || null;
      const lowestCandidates = sortedDesc.filter(
        (item) => (!top || item.habit.id !== top.habit.id) && item.metrics.consistency < 80
      );
      const lowest = lowestCandidates.length > 0 ? lowestCandidates[lowestCandidates.length - 1] : null;

      return {
        todayDueCount: due,
        todayCompletedScore: Number(doneScore.toFixed(1)),
        topPerformer: top,
        needsAttention: lowest,
      };
    }, [habits, metricsMap]);

    const getRoutineText = (habit: DailyHabit): string | null => {
      if (!showRoutineLabel || habitSets.length === 0) return null;
      const ids = getHabitSetIds(habit);
      const names =
        ids.length === 0
          ? habitSets[0]
            ? [habitSets[0].name]
            : []
          : ids
              .map((id) => habitSets.find((s) => s.id === id)?.name)
              .filter((name): name is string => Boolean(name));
      if (names.length === 0) return null;
      return names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0];
    };

    const formatStreakShort = (days: number) => (lang === 'th' ? `${days} วัน` : `${days}d`);

    const activeTrendPoint = hoveredTrendIdx !== null ? trend14[hoveredTrendIdx] : null;
    const activeWeekdayPoint = hoveredWeekdayIdx !== null ? weekdayPerf[hoveredWeekdayIdx] : null;
    const todayPct =
      todayDueCount > 0 ? Math.min(100, Math.round((todayCompletedScore / todayDueCount) * 100)) : 100;

    if (habits.length === 0) return null;

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 mb-5">
        {/* 1. 14-Day Momentum Trend */}
        <div className="lg:col-span-4 glass-card p-4 sm:p-5 rounded-2xl border border-purple-200/75 bg-white/95 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-purple-600 shrink-0" />
                <span className="truncate">{t.analytics.momentum14d}</span>
              </h2>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
                {t.analytics.dailyCompletionRate}
              </p>
            </div>

            <div className="shrink-0">
              {activeTrendPoint ? (
                <div className="px-2 py-1 rounded-xl bg-purple-50 border border-purple-200/80 text-[10.5px] sm:text-[11px] font-bold text-purple-900 whitespace-nowrap">
                  <span>{activeTrendPoint.isToday ? t.common.today : formatDayMonth(activeTrendPoint.dateStr, lang)}</span>
                  <span className="mx-1 text-purple-300">·</span>
                  <span className="text-purple-700">
                    {activeTrendPoint.rate >= 0
                      ? `${activeTrendPoint.completedScore}/${activeTrendPoint.scheduledCount} (${activeTrendPoint.rate}%)`
                      : pick('Off', 'พัก')}
                  </span>
                </div>
              ) : (
                <div className="px-2.5 py-1 rounded-xl bg-purple-50 border border-purple-200/70 text-[10.5px] sm:text-[11px] font-bold text-purple-800 whitespace-nowrap">
                  {pick('Avg', 'เฉลี่ย')} <span className="text-purple-600 font-black">{trend14Avg}%</span>
                </div>
              )}
            </div>
          </div>

          <div
            className="select-none"
            onMouseLeave={() => setHoveredTrendIdx(null)}
          >
            {/* Plot area with accurate 50% midline */}
            <div className="relative h-24 sm:h-28 pt-1.5 flex items-end gap-1 sm:gap-1.5">
              {/* Accurate 50% Midline reference inside bar plot */}
              <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-purple-200/80 pointer-events-none">
                <span className="absolute -top-3.5 left-0 text-[8.5px] font-bold text-purple-400/90 bg-white/80 px-0.5 rounded">
                  50%
                </span>
              </div>

              {trend14.map((point, idx) => {
                const isHovered = hoveredTrendIdx === idx;
                const isOff = point.rate < 0;
                const isZero = point.rate === 0;
                const barHeight = isOff ? 8 : isZero ? 6 : Math.max(12, point.rate);

                let barClass = 'bg-slate-200/80';
                if (!isOff) {
                  if (point.rate >= 80) {
                    barClass = 'bg-gradient-to-t from-purple-600 via-fuchsia-500 to-pink-400';
                  } else if (point.rate >= 50) {
                    barClass = 'bg-gradient-to-t from-purple-500 to-violet-400';
                  } else if (point.rate > 0) {
                    barClass = 'bg-gradient-to-t from-amber-500 to-amber-300';
                  } else {
                    barClass = 'bg-rose-300/85';
                  }
                }

                return (
                  <button
                    key={point.dateStr}
                    type="button"
                    data-sound="none"
                    onMouseEnter={() => setHoveredTrendIdx(idx)}
                    onFocus={() => setHoveredTrendIdx(idx)}
                    onClick={() => setHoveredTrendIdx((prev) => (prev === idx ? null : idx))}
                    className="flex-1 h-full flex items-end justify-center relative group focus:outline-none py-0.5"
                    aria-label={`${point.shortDate}: ${
                      isOff ? 'No scheduled habits' : `${point.rate}% (${point.completedScore}/${point.scheduledCount})`
                    }`}
                  >
                    <div
                      className={`w-full max-w-[18px] rounded-t-md transition-all duration-200 ${barClass} ${
                        isOff ? 'border border-dashed border-slate-300 bg-transparent' : ''
                      } ${isHovered ? 'scale-x-110 ring-2 ring-purple-400/75 brightness-105' : ''} ${
                        point.isToday ? 'ring-2 ring-amber-400/90' : ''
                      }`}
                      style={{ height: `${barHeight}%`, minHeight: isZero || isOff ? '4px' : '10px' }}
                    />
                  </button>
                );
              })}
            </div>

            {/* Day numbers row (separate from plot so 50% line is geometrically exact) */}
            <div className="flex items-center gap-1 sm:gap-1.5 mt-1.5">
              {trend14.map((point, idx) => {
                const isHovered = hoveredTrendIdx === idx;
                return (
                  <button
                    key={`lbl-${point.dateStr}`}
                    type="button"
                    data-sound="none"
                    onMouseEnter={() => setHoveredTrendIdx(idx)}
                    onClick={() => setHoveredTrendIdx((prev) => (prev === idx ? null : idx))}
                    className={`flex-1 text-center text-[9px] sm:text-[10px] leading-none font-bold transition-colors focus:outline-none ${
                      point.isToday
                        ? 'text-amber-600 font-black'
                        : isHovered
                        ? 'text-purple-700'
                        : 'text-slate-400'
                    }`}
                  >
                    {point.dayNumber}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 2. Weekday Rhythm (Sun - Sat) */}
        <div className="lg:col-span-4 glass-card p-4 sm:p-5 rounded-2xl border border-purple-200/75 bg-white/95 flex flex-col justify-between gap-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-fuchsia-600 shrink-0" />
                <span className="truncate">{t.analytics.weekdayRhythm}</span>
              </h2>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
                {t.analytics.byDayOfWeek90d}
              </p>
            </div>
            <div className="shrink-0">
              {activeWeekdayPoint ? (
                <span className="inline-block px-2 py-1 rounded-xl text-[10.5px] sm:text-[11px] font-bold bg-purple-50 text-purple-900 border border-purple-200/80 whitespace-nowrap">
                  {weekdayShort[activeWeekdayPoint.dayIndex]}:{' '}
                  {activeWeekdayPoint.rate >= 0 ? (
                    <span className="text-purple-700">
                      {activeWeekdayPoint.rate}% ({activeWeekdayPoint.completedScore}/{activeWeekdayPoint.scheduledCount})
                    </span>
                  ) : (
                    <span className="text-slate-400">{pick('Off', 'ไม่มีตาราง')}</span>
                  )}
                </span>
              ) : bestWeekday ? (
                <span className="inline-block px-2 py-1 rounded-xl text-[10.5px] sm:text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/90 whitespace-nowrap">
                  {t.analytics.peak}: {weekdayShort[bestWeekday.dayIndex]} {bestWeekday.rate}%
                </span>
              ) : null}
            </div>
          </div>

          <div
            className="grid grid-cols-7 gap-1 sm:gap-1.5 items-end h-28 sm:h-32 pt-1 select-none"
            onMouseLeave={() => setHoveredWeekdayIdx(null)}
          >
            {weekdayPerf.map((day, idx) => {
              const style = WEEKDAY_STYLES[day.dayIndex];
              const localizedDayLabel = weekdayShort[day.dayIndex];
              const isUnscheduled = day.rate < 0;
              const isBest = bestWeekday?.dayIndex === day.dayIndex && day.rate > 0;
              const isHovered = hoveredWeekdayIdx === idx;
              const fillPct = isUnscheduled ? 0 : Math.max(8, day.rate);

              return (
                <button
                  key={day.dayIndex}
                  type="button"
                  data-sound="none"
                  onMouseEnter={() => setHoveredWeekdayIdx(idx)}
                  onFocus={() => setHoveredWeekdayIdx(idx)}
                  onClick={() => setHoveredWeekdayIdx((prev) => (prev === idx ? null : idx))}
                  className="h-full flex flex-col items-center justify-end gap-1 focus:outline-none group"
                  aria-label={
                    isUnscheduled
                      ? `${localizedDayLabel}: ${pick('No scheduled habits', 'ไม่มีกิจวัตร')}`
                      : `${localizedDayLabel}: ${day.rate}% (${day.completedScore}/${day.scheduledCount})`
                  }
                >
                  <span
                    className={`text-[9.5px] sm:text-[10px] font-extrabold leading-none transition-colors ${
                      isUnscheduled
                        ? 'text-slate-300'
                        : isHovered
                        ? 'text-purple-700'
                        : isBest
                        ? 'text-emerald-600'
                        : 'text-slate-600'
                    }`}
                  >
                    {isUnscheduled ? '—' : `${day.rate}%`}
                  </span>

                  <div
                    className={`w-full max-w-[26px] flex-1 bg-slate-100/90 rounded-lg p-0.5 flex items-end overflow-hidden border transition-colors ${
                      isHovered ? 'border-purple-400 ring-1 ring-purple-300/60' : 'border-slate-200/70'
                    }`}
                  >
                    {!isUnscheduled && (
                      <div
                        className={`w-full rounded-md transition-all duration-500 ${
                          isBest
                            ? 'bg-gradient-to-t from-emerald-500 to-teal-400'
                            : day.rate >= 70
                            ? 'bg-gradient-to-t from-purple-600 to-fuchsia-400'
                            : day.rate >= 45
                            ? 'bg-gradient-to-t from-amber-500 to-amber-300'
                            : 'bg-gradient-to-t from-rose-500 to-rose-300'
                        }`}
                        style={{ height: `${fillPct}%` }}
                      />
                    )}
                  </div>

                  <span
                    className={`w-full text-center py-0.5 rounded-md border text-[9px] sm:text-[10px] font-extrabold leading-none whitespace-nowrap ${style.pill}`}
                  >
                    {localizedDayLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {weakestWeekday && weakestWeekday.rate < 75 && (
            <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
              <span className="truncate">
                {t.analytics.lowestRhythmOn} <strong className="text-slate-700">{weekdayShort[weakestWeekday.dayIndex]}</strong> (
                {weakestWeekday.rate}%)
              </span>
            </p>
          )}
        </div>

        {/* 3. Today's Pace & Habit Spotlight */}
        <div className="lg:col-span-4 glass-card p-4 sm:p-5 rounded-2xl border border-purple-200/75 bg-white/95 flex flex-col justify-between gap-3">
          {/* Today's Pace (Unified Header Typography with Cards 1 & 2) */}
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-purple-600 shrink-0" />
                  <span className="truncate">{t.analytics.todaysPace}</span>
                </h2>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
                  {pick('Daily progress & spotlight', 'ความคืบหน้าและไฮไลต์ประจำวัน')}
                </p>
              </div>
              <span
                className={`shrink-0 px-2.5 py-1 rounded-xl text-[10.5px] sm:text-[11px] font-extrabold border whitespace-nowrap ${
                  todayPct >= 100
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/90'
                    : 'bg-purple-50 text-purple-700 border-purple-200/70'
                }`}
              >
                {todayDueCount === 0
                  ? t.analytics.restDay
                  : `${todayCompletedScore}/${todayDueCount} (${todayPct}%)`}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-purple-100/90 overflow-hidden border border-purple-200/50">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  todayPct >= 100
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                    : 'bg-gradient-to-r from-purple-600 via-fuchsia-500 to-pink-500'
                }`}
                style={{ width: `${todayDueCount === 0 ? 100 : todayPct}%` }}
              />
            </div>
          </div>

          {/* Spotlight Rows (Interactive — Click to focus & jump to card) */}
          <div className="space-y-2">
            {topPerformer && (() => {
              const isSelected = selectedHabitId === topPerformer.habit.id;
              return (
                <button
                  type="button"
                  onClick={() => onSelectHabit?.(topPerformer.habit.id)}
                  className={`w-full text-left p-2.5 rounded-xl bg-amber-50/75 hover:bg-amber-50 border transition flex items-center justify-between gap-2 group ${
                    isSelected
                      ? 'border-purple-500 ring-2 ring-purple-400/40'
                      : 'border-amber-200/80 hover:border-amber-300'
                  }`}
                  title={pick('Click to focus this habit', 'คลิกเพื่อดูรายละเอียดกิจวัตรนี้')}
                >
                  <div className="min-w-0 flex items-center gap-2 flex-1">
                    <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                      <Crown className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700/90 flex items-center gap-1 min-w-0">
                        <span className="whitespace-nowrap shrink-0">{t.analytics.topPerformer}</span>
                        {getRoutineText(topPerformer.habit) && (
                          <span className="normal-case tracking-normal text-amber-800/70 truncate min-w-0">
                            · {getRoutineText(topPerformer.habit)}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-extrabold text-slate-900 truncate group-hover:text-purple-700 transition-colors flex items-center gap-1.5 mt-0.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: getHabitColorHex(topPerformer.habit, allHabits) }}
                        />
                        <span className="truncate">{topPerformer.habit.title}</span>
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-1.5">
                    <div className="text-right">
                      <div className="text-xs font-black text-amber-700 leading-tight">
                        {topPerformer.metrics.consistency}%
                      </div>
                      <div className="text-[10px] font-bold text-orange-600 inline-flex items-center gap-0.5 mt-0.5 whitespace-nowrap">
                        <Flame className="w-2.5 h-2.5" />
                        {formatStreakShort(topPerformer.metrics.streak)}
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-amber-500/70 group-hover:text-purple-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                </button>
              );
            })()}

            {needsAttention ? (() => {
              const isSelected = selectedHabitId === needsAttention.habit.id;
              return (
                <button
                  type="button"
                  onClick={() => onSelectHabit?.(needsAttention.habit.id)}
                  className={`w-full text-left p-2.5 rounded-xl bg-rose-50/65 hover:bg-rose-50 border transition flex items-center justify-between gap-2 group ${
                    isSelected
                      ? 'border-purple-500 ring-2 ring-purple-400/40'
                      : 'border-rose-200/75 hover:border-rose-300'
                  }`}
                  title={pick('Click to focus this habit', 'คลิกเพื่อดูรายละเอียดกิจวัตรนี้')}
                >
                  <div className="min-w-0 flex items-center gap-2 flex-1">
                    <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                      <AlertCircle className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700/90 flex items-center gap-1 min-w-0">
                        <span className="whitespace-nowrap shrink-0">{t.analytics.needsFocus}</span>
                        {getRoutineText(needsAttention.habit) && (
                          <span className="normal-case tracking-normal text-rose-800/70 truncate min-w-0">
                            · {getRoutineText(needsAttention.habit)}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-extrabold text-slate-900 truncate group-hover:text-purple-700 transition-colors flex items-center gap-1.5 mt-0.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: getHabitColorHex(needsAttention.habit, allHabits) }}
                        />
                        <span className="truncate">{needsAttention.habit.title}</span>
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-1.5">
                    <div className="text-right">
                      <div className="text-xs font-black text-rose-600 leading-tight">
                        {needsAttention.metrics.consistency}%
                      </div>
                      <div className="text-[10px] font-bold text-slate-500 inline-flex items-center gap-0.5 mt-0.5 whitespace-nowrap">
                        <Flame className="w-2.5 h-2.5 text-slate-400" />
                        {formatStreakShort(needsAttention.metrics.streak)}
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-rose-400/80 group-hover:text-purple-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                </button>
              );
            })() : (
              <div className="p-2.5 rounded-xl bg-emerald-50/75 border border-emerald-200/80 flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-emerald-900">{t.analytics.strongMomentum}</div>
                  <div className="text-[10px] font-medium text-emerald-700">
                    {t.analytics.allSteady}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);
