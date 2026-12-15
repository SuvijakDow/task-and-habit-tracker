import React, { useMemo, useState } from 'react';
import { Check, Clock, Flame, Link2, Pencil, Radio, Sparkles, Trash2 } from 'lucide-react';
import { DailyHabit, getTaskLinkChips } from '@/types';
import { hexToRgba } from '@/utils/colorUtils';
import {
  getHabitTimeSlotsForDay,
  timeToMinutes,
} from '@/utils/habitSchedule';
import { calculateStreak } from '@/utils/habitStats';
import { LinkChipsRow, TaskSmartChip } from '@/components/tasks/TaskSmartChip';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { useLanguage } from '@/context/LanguageContext';
import { formatScheduledDaysLocalized } from '@/i18n';

interface HabitCardProps {
  habit: DailyHabit;
  todayDate: string;
  todayDayIndex: number;
  nowMinutes: number;
  isUpNext?: boolean;
  colorHex: string;
  onToggleCompletion: (habitId: string, isCompletedToday: boolean) => void;
  onProgressChange: (habitId: string, newProgress: number) => void;
  onEdit: (habit: DailyHabit) => void;
  onDelete: (habitId: string) => void;
}

export const HabitCard = React.memo(function HabitCard({
  habit,
  todayDate,
  todayDayIndex,
  nowMinutes,
  isUpNext = false,
  colorHex,
  onToggleCompletion,
  onProgressChange,
  onEdit,
  onDelete,
}: HabitCardProps) {
  const { lang, t, pick } = useLanguage();
  const [isDetailExpanded, setIsDetailExpanded] = useState(false);
  const linkChips = useMemo(() => getTaskLinkChips(habit), [habit]);
  const isCompletedToday =
    habit.completedDates.includes(todayDate) ||
    Boolean(
      habit.targetValue &&
        habit.targetValue > 0 &&
        (habit.dailyProgress?.[todayDate] || 0) >= habit.targetValue
    );

  const isNotScheduledToday = Boolean(habit.notScheduledDates?.includes(todayDate));
  const isDueToday = !isNotScheduledToday && habit.scheduledDays.includes(todayDayIndex);

  const streak = useMemo(
    () =>
      calculateStreak(
        habit.completedDates || [],
        habit.scheduledDays,
        habit.targetValue,
        habit.dailyProgress,
        habit.notScheduledDates,
        habit.dailyTargets
      ),
    [
      habit.completedDates,
      habit.scheduledDays,
      habit.targetValue,
      habit.dailyProgress,
      habit.notScheduledDates,
      habit.dailyTargets,
    ]
  );

  const todaySlots = useMemo(
    () => (isDueToday ? getHabitTimeSlotsForDay(habit, todayDayIndex) : []),
    [habit, isDueToday, todayDayIndex]
  );

  const hasCustomSchedule = Boolean(
    habit.customSchedule && Object.keys(habit.customSchedule).length > 0
  );

  const isHappeningNow = useMemo(() => {
    if (!isDueToday || isCompletedToday) return false;
    return todaySlots.some((slot) => {
      const start = timeToMinutes(slot.startTime);
      const end = timeToMinutes(slot.endTime);
      const effectiveEnd = end > start ? end : start + 30;
      return nowMinutes >= start && nowMinutes < effectiveEnd;
    });
  }, [isDueToday, isCompletedToday, todaySlots, nowMinutes]);

  const timeDisplay = useMemo(() => {
    if (isDueToday && todaySlots.length > 0) {
      const first = todaySlots[0];
      const base = `${first.startTime}–${first.endTime}`;
      if (todaySlots.length > 1) {
        return {
          text: `${base} +${todaySlots.length - 1}`,
          tooltip: todaySlots.map((s) => `${s.startTime}–${s.endTime}`).join(', '),
        };
      }
      return {
        text: base,
        tooltip: hasCustomSchedule ? pick('Flexible schedule (today’s slot)', 'เวลาปรับตามวัน (ช่วงเวลาวันนี้)') : undefined,
      };
    }
    if (hasCustomSchedule) {
      return { text: t.habits.flexibleTimes, tooltip: pick('Different times per day of week', 'ตั้งเวลาต่างกันในแต่ละวัน') };
    }
    return { text: `${habit.startTime}–${habit.endTime}`, tooltip: undefined };
  }, [isDueToday, todaySlots, hasCustomSchedule, habit.startTime, habit.endTime, t, pick]);

  const cardStyleClass = isCompletedToday
    ? 'bg-emerald-50/45 border-emerald-200/85 shadow-2xs'
    : isHappeningNow
    ? 'bg-white border-pink-400/90 shadow-md ring-2 ring-pink-400/20'
    : isDueToday
    ? 'bg-white/95 border-purple-200/85 shadow-sm hover:border-purple-300'
    : 'bg-white/75 border-slate-200/75 opacity-80 hover:opacity-100';

  const currentProgress =
    habit.targetValue && habit.targetValue > 0
      ? habit.dailyProgress?.[todayDate] ?? (isCompletedToday ? habit.targetValue : 0)
      : 0;
  const target = habit.targetValue && habit.targetValue > 0 ? habit.targetValue : 0;
  const progressPercent =
    target > 0 ? Math.min(100, Math.round((currentProgress / target) * 100)) : 0;

  return (
    <div
      data-habit-row-id={habit.id}
      className={`glass-card relative w-full max-w-full min-w-0 overflow-hidden rounded-2xl border transition-[box-shadow,opacity,border-color,background-color] duration-200 group ${cardStyleClass} hover:shadow-md`}
    >
      {/* Left Color Accent Bar */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1.5 transition-colors duration-200"
        style={{ backgroundColor: isCompletedToday ? '#10b981' : colorHex }}
      />

      <div className="pl-3.5 pr-2.5 sm:pl-5 sm:pr-4 py-2.5 sm:py-3 min-w-0 w-full">
        <div className="flex flex-col gap-1.5 sm:gap-2 min-w-0 w-full">
        {/* Row 1: Checkbox + Single-Line Title (tap on mobile to expand full title & full Smart Chip) + Right Streak & Actions */}
        <div
          className={`flex justify-between gap-2 min-w-0 ${
            isDetailExpanded ? 'items-start sm:items-center' : 'items-center'
          }`}
        >
          <div
            className={`flex gap-2.5 min-w-0 flex-1 ${
              isDetailExpanded ? 'items-start sm:items-center' : 'items-center'
            }`}
          >
            <button
              type="button"
              role="checkbox"
              aria-checked={isCompletedToday}
              aria-label={`Mark ${habit.title} as ${
                isCompletedToday ? 'incomplete' : 'completed'
              }`}
              onClick={() => onToggleCompletion(habit.id, isCompletedToday)}
              className={`w-6 h-6 sm:w-6.5 sm:h-6.5 rounded-xl border-2 transition-[background-color,border-color,box-shadow,transform] duration-200 flex items-center justify-center shrink-0 active:scale-90 ${
                isCompletedToday
                  ? 'check-spring-pop bg-gradient-to-br from-emerald-500 to-teal-500 border-transparent text-white shadow-sm shadow-emerald-500/30'
                  : isHappeningNow
                  ? 'bg-pink-50 border-pink-400 text-transparent hover:bg-pink-100 hover:border-pink-500'
                  : 'bg-purple-50/90 border-purple-300 text-transparent hover:border-purple-500 hover:bg-purple-100'
              }`}
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </button>

            <h4
              onClick={() => setIsDetailExpanded((prev) => !prev)}
              className={`text-sm sm:text-base font-extrabold tracking-tight leading-snug cursor-pointer sm:cursor-default transition-all ${
                isDetailExpanded ? 'whitespace-normal break-words sm:truncate' : 'truncate'
              } ${isCompletedToday ? 'text-slate-500 line-through' : 'text-slate-900'}`}
              title={habit.title}
            >
              {habit.title}
            </h4>

            {isHappeningNow && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-extrabold bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-2xs shrink-0">
                <Radio className="w-2.5 h-2.5 animate-pulse" />
                <span>{t.habits.now}</span>
              </span>
            )}

            {!isHappeningNow && isUpNext && isDueToday && !isCompletedToday && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-extrabold bg-purple-100 text-purple-700 border border-purple-200/90 shrink-0">
                <Sparkles className="w-2.5 h-2.5 text-purple-500" />
                <span>{t.habits.next}</span>
              </span>
            )}
          </div>

          {/* Right Cluster: Real Streak Pill + Edit/Delete */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            <span
              className={`inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 rounded-lg text-[10.5px] sm:text-[11px] font-extrabold border mr-0.5 ${
                streak >= 3
                  ? 'bg-orange-50 text-orange-600 border-orange-200/90'
                  : streak > 0
                  ? 'bg-pink-50 text-pink-600 border-pink-200/80'
                  : 'bg-slate-50 text-slate-400 border-slate-200/80'
              }`}
              title={pick(
                `Current streak: ${streak} ${streak === 1 ? 'day' : 'days'} • Total completed: ${habit.completedDates.length}`,
                `Streak ปัจจุบัน: ${streak} วัน • ทำสะสมทั้งหมด: ${habit.completedDates.length} ครั้ง`
              )}
            >
              <Flame
                className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                  streak >= 3
                    ? 'text-orange-500'
                    : streak > 0
                    ? 'text-pink-500'
                    : 'text-slate-300'
                }`}
              />
              <span>{streak}d</span>
            </span>

            <button
              type="button"
              onClick={() => onEdit(habit)}
              className="p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-purple-700 hover:bg-purple-50 transition"
              title={pick('Edit habit', 'แก้ไขกิจวัตร')}
              aria-label={`${t.common.edit} ${habit.title}`}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onDelete(habit.id)}
              className="p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
              title={pick('Delete habit', 'ลบกิจวัตร')}
              aria-label={`${t.common.delete} ${habit.title}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Row 2: Optically aligned with Title text (pl-[28px] mobile / sm:pl-[30px] desktop) + Icon-Only Smart Chip on Mobile */}
        <div className="flex flex-wrap items-center gap-1.5 pl-[28px] sm:pl-[30px] min-w-0 w-full">
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] sm:text-xs font-bold border whitespace-nowrap shrink-0"
            style={{
              backgroundColor: hexToRgba(colorHex, 0.18),
              borderColor: hexToRgba(colorHex, 0.45),
              color: 'var(--text-primary, #1e1b4b)',
            }}
            title={timeDisplay.tooltip}
          >
            <Clock className="w-3 h-3 shrink-0" style={{ color: colorHex }} />
            <span>{timeDisplay.text}</span>
          </span>

          <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-100/90 border border-slate-200/80 text-[10.5px] sm:text-xs font-semibold text-slate-600 whitespace-nowrap shrink-0">
            {formatScheduledDaysLocalized(habit.scheduledDays, lang)}
          </span>

          {isNotScheduledToday && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-[10.5px] font-bold text-amber-700 whitespace-nowrap shrink-0">
              {pick('Excused', 'วันพัก')}
            </span>
          )}

          {linkChips.length > 0 && (
            <LinkChipsRow
              chips={linkChips}
              mode="responsive"
              isExpanded={isDetailExpanded}
              onToggleExpand={() => setIsDetailExpanded((prev) => !prev)}
            />
          )}
        </div>
        </div>

        {/* Tap-to-Expand Full Smart Chips Preview (Mobile: all links | Desktop: extra links when 2+) */}
        {linkChips.length > 0 && (
          <div
            className={`${
              linkChips.length >= 2 ? '' : 'sm:hidden'
            } pl-[28px] sm:pl-[30px] min-w-0`}
          >
            <SmoothCollapse isOpen={isDetailExpanded} unmountOnExit durationMs={220}>
              <div className="mt-2 rounded-2xl bg-purple-50/75 border border-purple-200/80 px-3 py-2 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-purple-700/85">
                  <Link2 className="w-3 h-3 shrink-0" />
                  <span className="sm:hidden">
                    {linkChips.length > 1
                      ? pick(`Attached Links (${linkChips.length})`, `ลิงก์ที่แนบ (${linkChips.length})`)
                      : pick('Attached Link', 'ลิงก์ที่แนบ')}
                  </span>
                  <span className="hidden sm:inline">
                    {pick(
                      `More Attached Links (+${linkChips.length - 1})`,
                      `ลิงก์ที่แนบเพิ่มเติม (+${linkChips.length - 1})`
                    )}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  {linkChips.map((chip, idx) => (
                    <TaskSmartChip
                      key={`${chip.url}-${idx}`}
                      chip={chip}
                      className={`${
                        idx === 0 && linkChips.length >= 2 ? 'sm:hidden' : ''
                      } !text-xs !py-1 !px-2.5 !rounded-xl max-w-full`}
                    />
                  ))}
                </div>
              </div>
            </SmoothCollapse>
          </div>
        )}

        {/* Row 3 (Optional): Compact Full-Width Quantitative Target Progress */}
        {target > 0 && (
          <div className="mt-2 sm:pl-[30px]">
            <div className="flex items-center gap-2 py-1 px-2 rounded-xl bg-purple-50/65 border border-purple-100/90">
              <div className="inline-flex items-center gap-1 bg-white border border-purple-200/90 rounded-lg p-0.5 shadow-2xs shrink-0">
                <button
                  type="button"
                  onClick={() => onProgressChange(habit.id, currentProgress - 1)}
                  className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-purple-100/80 text-purple-800 font-bold hover:bg-purple-200 active:scale-90 flex items-center justify-center text-xs sm:text-sm transition disabled:opacity-35"
                  disabled={currentProgress <= 0}
                  aria-label="Decrease progress"
                >
                  −
                </button>
                <div className="flex items-center gap-1 px-1">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={currentProgress === 0 ? '' : currentProgress}
                    placeholder="0"
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^0-9]/g, '');
                      if (raw === '') {
                        onProgressChange(habit.id, 0);
                      } else {
                        const parsed = parseInt(raw, 10);
                        const val = Math.min(target, Math.max(0, parsed));
                        onProgressChange(habit.id, val);
                      }
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="h-5 sm:h-6 text-center text-[11px] sm:text-xs font-extrabold text-purple-900 bg-purple-50/80 rounded border border-purple-200/80 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-400 px-1 transition-all"
                    style={{ width: `${Math.max(2.1, String(currentProgress).length + 1.4)}ch` }}
                  />
                  <span className="text-[11px] sm:text-xs font-bold text-purple-900/90 whitespace-nowrap pr-0.5">
                    / {target} {habit.targetUnit || ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onProgressChange(habit.id, currentProgress + 1)}
                  className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-gradient-to-r from-purple-600 to-pink-500 text-white font-bold hover:opacity-90 active:scale-90 flex items-center justify-center text-xs sm:text-sm transition disabled:opacity-35"
                  disabled={currentProgress >= target}
                  aria-label="Increase progress"
                >
                  +
                </button>
              </div>

              <div className="flex-1 h-2 bg-purple-200/70 rounded-full overflow-hidden min-w-[36px]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    progressPercent >= 100
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                      : 'bg-gradient-to-r from-purple-500 via-pink-500 to-amber-400'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <span
                className={`text-[11px] font-black shrink-0 ${
                  progressPercent >= 100 ? 'text-emerald-600' : 'text-purple-800'
                }`}
              >
                {progressPercent}%
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
