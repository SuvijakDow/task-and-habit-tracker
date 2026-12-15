import React, { useMemo, useState } from 'react';
import { CalendarClock, Check, Clock, RotateCcw } from 'lucide-react';
import { DailyHabit } from '@/types';
import { WEEKDAY_STYLES } from '@/constants/calendar';
import { WEEKDAY_FULL_BY_LANG, WEEKDAY_SHORT_BY_LANG } from '@/i18n';
import { useLanguage } from '@/context/LanguageContext';
import { hexToRgba } from '@/utils/colorUtils';
import { getHabitTimeSlotsForDay, timeToMinutes } from '@/utils/habitSchedule';

interface HabitTimelineProps {
  habits: DailyHabit[];
  todayDate: string;
  todayDayIndex: number;
  nowMinutes: number;
  getHabitColor: (habitId: string) => string;
  onToggleCompletion?: (habitId: string, isCompletedToday: boolean) => void;
  onEditHabit?: (habit: DailyHabit) => void;
  className?: string;
}

interface PositionedSlot {
  habit: DailyHabit;
  startTime: string;
  endTime: string;
  slotIndex: number;
  column: number;
  totalColumns: number;
}

const HOUR_ROW_HEIGHT = 54;
const DEFAULT_START_HOUR = 8;
const DEFAULT_END_HOUR = 21;

const formatMinutesHHMM = (mins: number): string => {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

export const HabitTimeline: React.FC<HabitTimelineProps> = React.memo(
  ({
    habits,
    todayDate,
    todayDayIndex,
    nowMinutes,
    getHabitColor,
    onToggleCompletion,
    onEditHabit,
    className = '',
  }) => {
    const { lang, t, pick } = useLanguage();
    const weekdayShort = WEEKDAY_SHORT_BY_LANG[lang];
    const weekdayFull = WEEKDAY_FULL_BY_LANG[lang];
    const [selectedDay, setSelectedDay] = useState<number>(todayDayIndex);
    const isViewingToday = selectedDay === todayDayIndex;

    // Count scheduled slots per weekday for tiny indicator badges on the 7-day strip
    const slotCountsByDay = useMemo(() => {
      return [0, 1, 2, 3, 4, 5, 6].map((dayIdx) => {
        let count = 0;
        for (const h of habits) {
          count += getHabitTimeSlotsForDay(h, dayIdx).length;
        }
        return count;
      });
    }, [habits]);

    const selectedDaySlots = useMemo(() => {
      return habits.flatMap((h) => {
        if (isViewingToday && h.notScheduledDates?.includes(todayDate)) {
          return [];
        }
        const slots = getHabitTimeSlotsForDay(h, selectedDay);
        return slots.map((slot, slotIndex) => ({
          habit: h,
          startTime: slot.startTime,
          endTime: slot.endTime,
          slotIndex,
        }));
      });
    }, [habits, selectedDay, isViewingToday, todayDate]);

    const sortedSlots = useMemo(() => {
      return [...selectedDaySlots].sort(
        (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
      );
    }, [selectedDaySlots]);

    const timeRange = useMemo(() => {
      if (sortedSlots.length === 0) {
        return { startHour: DEFAULT_START_HOUR, endHour: DEFAULT_END_HOUR };
      }

      const times = sortedSlots.flatMap((item) => [
        timeToMinutes(item.startTime),
        timeToMinutes(item.endTime),
      ]);

      const minMinutes = Math.min(...times);
      const maxMinutes = Math.max(...times);

      const startHour = Math.max(0, Math.min(DEFAULT_START_HOUR, Math.floor(minMinutes / 60)));
      const endHour = Math.min(24, Math.max(DEFAULT_END_HOUR, Math.ceil(maxMinutes / 60)));

      return { startHour, endHour };
    }, [sortedSlots]);

    const positionedSlots = useMemo(() => {
      const positioned: PositionedSlot[] = [];
      const columns: number[] = new Array(sortedSlots.length).fill(-1);

      for (let i = 0; i < sortedSlots.length; i++) {
        const slot = sortedSlots[i];
        const startMin = timeToMinutes(slot.startTime);
        const endMin = Math.max(startMin + 15, timeToMinutes(slot.endTime));

        const takenColumns = new Set<number>();
        for (let j = 0; j < i; j++) {
          const other = sortedSlots[j];
          const otherStart = timeToMinutes(other.startTime);
          const otherEnd = Math.max(otherStart + 15, timeToMinutes(other.endTime));

          if (startMin < otherEnd && endMin > otherStart) {
            takenColumns.add(columns[j]);
          }
        }

        let col = 0;
        while (takenColumns.has(col)) col++;
        columns[i] = col;
      }

      for (let i = 0; i < sortedSlots.length; i++) {
        const slot = sortedSlots[i];
        const startMin = timeToMinutes(slot.startTime);
        const endMin = Math.max(startMin + 15, timeToMinutes(slot.endTime));

        let maxColInGroup = columns[i];
        for (let j = 0; j < sortedSlots.length; j++) {
          const other = sortedSlots[j];
          const otherStart = timeToMinutes(other.startTime);
          const otherEnd = Math.max(otherStart + 15, timeToMinutes(other.endTime));

          if (startMin < otherEnd && endMin > otherStart) {
            maxColInGroup = Math.max(maxColInGroup, columns[j]);
          }
        }

        positioned.push({
          ...slot,
          column: columns[i],
          totalColumns: maxColInGroup + 1,
        });
      }

      return positioned;
    }, [sortedSlots]);

    const totalGridMinutes = (timeRange.endHour - timeRange.startHour) * 60;
    const startHourMin = timeRange.startHour * 60;
    const endHourMin = timeRange.endHour * 60;
    const showNowLine = isViewingToday && nowMinutes >= startHourMin && nowMinutes <= endHourMin;
    const nowTopPercent = showNowLine
      ? ((nowMinutes - startHourMin) / totalGridMinutes) * 100
      : 0;

    const getSlotPosition = (slot: PositionedSlot) => {
      const startMin = timeToMinutes(slot.startTime);
      const endMin = Math.max(startMin + 20, timeToMinutes(slot.endTime));

      const topPercent = ((startMin - startHourMin) / totalGridMinutes) * 100;
      const heightPercent = ((endMin - startMin) / totalGridMinutes) * 100;
      const leftPercent = (slot.column / Math.max(slot.totalColumns, 1)) * 100;
      const widthPercent = 100 / Math.max(slot.totalColumns, 1);

      return { topPercent, heightPercent, leftPercent, widthPercent };
    };

    const totalHeightPx = (timeRange.endHour - timeRange.startHour) * HOUR_ROW_HEIGHT;

    return (
      <div
        className={`glass-card rounded-2xl border border-purple-200/80 bg-white/95 p-3.5 sm:p-4 shadow-sm flex flex-col gap-3 ${className}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-purple-100/90 text-purple-700 border border-purple-200/80 flex items-center justify-center shrink-0">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  {lang === 'th'
                    ? `${t.habits.timelineTitle}${weekdayFull[selectedDay]}`
                    : `${weekdayFull[selectedDay]}'s ${t.habits.timelineTitle}`}
                </h3>
                {isViewingToday && (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-100 border border-amber-300/80 text-amber-900 text-[10px] font-black uppercase tracking-wider shrink-0">
                    {t.common.today}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                {sortedSlots.length === 0
                  ? pick('Free schedule', 'ตารางว่าง')
                  : pick(
                      `${sortedSlots.length} ${sortedSlots.length === 1 ? 'block' : 'blocks'} scheduled`,
                      `มี ${sortedSlots.length} ช่วงเวลา`
                    )}
                {isViewingToday && (
                  <span className="text-purple-600 font-semibold">
                    {' '}
                    • {formatMinutesHHMM(nowMinutes)}
                  </span>
                )}
              </p>
            </div>
          </div>

          {!isViewingToday && (
            <button
              type="button"
              data-sound="switch"
              onClick={() => setSelectedDay(todayDayIndex)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition shadow-sm shrink-0"
              title={pick('Jump back to Today', 'กลับไปวันนี้')}
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t.common.today}</span>
            </button>
          )}
        </div>

        {/* 7-Day Interactive Pill Strip (Sun - Sat) */}
        <div className="grid grid-cols-7 gap-1 bg-purple-50/60 p-1 rounded-xl border border-purple-100/90">
          {weekdayShort.map((label, dayIdx) => {
            const isSelected = dayIdx === selectedDay;
            const isToday = dayIdx === todayDayIndex;
            const count = slotCountsByDay[dayIdx];
            const style = WEEKDAY_STYLES[dayIdx];

            return (
              <button
                key={label}
                type="button"
                data-sound="switch"
                onClick={() => setSelectedDay(dayIdx)}
                className={`py-1.5 px-0.5 rounded-lg border transition-all flex flex-col items-center justify-center gap-0.5 focus:outline-none ${
                  isSelected
                    ? `${style.pill} ring-2 ring-purple-500/40 scale-[1.02] font-black`
                    : 'bg-white/80 hover:bg-white border-transparent text-slate-600 font-bold'
                }`}
              >
                <span className="text-[10px] sm:text-[11px] leading-none">{label}</span>
                <span className="flex items-center gap-0.5 h-1.5">
                  {isToday ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  ) : count > 0 ? (
                    <span
                      className={`w-1 h-1 rounded-full ${
                        isSelected ? 'bg-current opacity-70' : 'bg-purple-300'
                      }`}
                    />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>

        {/* Timeline Body */}
        {sortedSlots.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-2xl bg-purple-50/40 border border-dashed border-purple-200/90">
            <Clock className="w-8 h-8 text-purple-300 mx-auto mb-2" />
            <p className="text-xs sm:text-sm font-bold text-slate-700">
              {isViewingToday
                ? pick('No habits scheduled for today', 'ไม่มีกิจวัตรที่ตั้งไว้สำหรับวันนี้')
                : pick(
                    `No habits scheduled for ${weekdayFull[selectedDay]}`,
                    `ไม่มีกิจวัตรในวัน${weekdayFull[selectedDay]}`
                  )}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t.habits.noScheduledOnDaySub}
            </p>
          </div>
        ) : (
          <div className="relative overflow-y-auto max-h-[760px] pr-0.5">
            <div className="flex min-w-full py-2.5">
              {/* Time labels (padded top/bottom so first & last hour are never clipped) */}
              <div
                className="w-11 sm:w-12 shrink-0 relative"
                style={{ height: `${totalHeightPx}px` }}
              >
                {Array.from({ length: timeRange.endHour - timeRange.startHour + 1 }).map((_, i) => {
                  const hour = timeRange.startHour + i;
                  return (
                    <span
                      key={`label-${hour}`}
                      className="absolute right-2 -translate-y-1/2 text-[10.5px] font-bold text-slate-400 tabular-nums leading-none select-none"
                      style={{ top: `${i * HOUR_ROW_HEIGHT}px` }}
                    >
                      {String(hour).padStart(2, '0')}:00
                    </span>
                  );
                })}
              </div>

              {/* Grid Canvas */}
              <div
                className="flex-1 relative rounded-2xl bg-purple-50/35 border border-purple-100/90 overflow-hidden"
                style={{ height: `${totalHeightPx}px` }}
              >
                {/* Hour lines */}
                {Array.from({ length: timeRange.endHour - timeRange.startHour }).map((_, i) => (
                  <div
                    key={`line-${i}`}
                    className="absolute left-0 right-0 border-b border-purple-100/80 last:border-b-0"
                    style={{
                      top: `${i * HOUR_ROW_HEIGHT}px`,
                      height: `${HOUR_ROW_HEIGHT}px`,
                    }}
                  />
                ))}

                {/* Habit Time Blocks */}
                {positionedSlots.map((item, idx) => {
                  const habit = item.habit;
                  const { topPercent, heightPercent, leftPercent, widthPercent } =
                    getSlotPosition(item);
                  const isCompleted =
                    isViewingToday &&
                    (habit.completedDates.includes(todayDate) ||
                      Boolean(
                        habit.targetValue &&
                          habit.targetValue > 0 &&
                          (habit.dailyProgress?.[todayDate] || 0) >= habit.targetValue
                      ));
                  const colorHex = getHabitColor(habit.id);
                  const sMin = timeToMinutes(item.startTime);
                  const eMin = Math.max(sMin + 20, timeToMinutes(item.endTime));
                  const durationMins = eMin - sMin;
                  const isNow =
                    isViewingToday && !isCompleted && nowMinutes >= sMin && nowMinutes < eMin;

                  return (
                    <div
                      key={`${habit.id}-${item.startTime}-${idx}`}
                      className="absolute px-1 py-0.5 transition-all hover:z-30"
                      style={{
                        top: `${topPercent}%`,
                        left: `${leftPercent}%`,
                        width: `${widthPercent}%`,
                        height: `${heightPercent}%`,
                        minHeight: '32px',
                      }}
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => onEditHabit?.(habit)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onEditHabit?.(habit);
                          }
                        }}
                        title={pick(
                          `${habit.title} (${item.startTime}–${item.endTime}) • Click to edit`,
                          `${habit.title} (${item.startTime}–${item.endTime}) • คลิกเพื่อแก้ไข`
                        )}
                        className={`w-full h-full rounded-xl border border-l-4 px-2.5 py-1 flex items-center justify-between gap-1.5 cursor-pointer transition-all hover:shadow-md overflow-hidden ${
                          isNow
                            ? 'ring-2 ring-pink-400/80 shadow-sm'
                            : 'shadow-sm'
                        } ${isCompleted ? 'opacity-70' : ''}`}
                        style={{
                          backgroundColor: isCompleted
                            ? 'var(--status-done-bg)'
                            : hexToRgba(colorHex, 0.2),
                          borderColor: isCompleted
                            ? 'var(--status-done-border)'
                            : hexToRgba(colorHex, 0.55),
                          borderLeftColor: isCompleted ? 'var(--status-done-accent)' : colorHex,
                        }}
                      >
                        <div
                          className={`min-w-0 flex-1 ${
                            durationMins < 35
                              ? 'flex items-center gap-1.5'
                              : 'flex flex-col justify-center'
                          }`}
                        >
                          <p
                            className={`text-xs font-extrabold truncate leading-tight ${
                              isCompleted ? 'text-emerald-800 line-through' : 'text-slate-900'
                            }`}
                          >
                            {habit.title}
                          </p>
                          <p
                            className={`text-[10px] font-bold truncate leading-tight shrink-0 tabular-nums ${
                              isCompleted ? 'text-emerald-600/90' : 'text-slate-600'
                            }`}
                          >
                            {item.startTime}–{item.endTime}
                          </p>
                        </div>

                        {isViewingToday && onToggleCompletion && (
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isCompleted}
                            aria-label={`Toggle ${habit.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleCompletion(habit.id, isCompleted);
                            }}
                            className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition active:scale-90 ${
                              isCompleted
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : 'bg-white/90 border-purple-300 text-transparent hover:border-purple-500'
                            }`}
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Live NOW Time Indicator Line */}
                {showNowLine && (
                  <div
                    className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                    style={{ top: `${nowTopPercent}%`, transform: 'translateY(-50%)' }}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-[var(--bg-surface-solid)] shadow-sm -ml-1 shrink-0" />
                    <div className="flex-1 h-[2px] bg-gradient-to-r from-rose-500 via-pink-500 to-rose-400/70" />
                    <span className="px-1.5 py-0.5 mr-1 rounded-md bg-rose-500 text-white text-[9px] font-black shadow-sm tabular-nums">
                      {formatMinutesHHMM(nowMinutes)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Subtle footer tip */}
        <p className="text-[10.5px] text-slate-400 font-medium flex items-center justify-between px-0.5">
          <span>{pick('Click any block to edit schedule', 'แตะที่บล็อกเพื่อแก้ไขเวลา')}</span>
          {isViewingToday && onToggleCompletion && (
            <span>{pick('Tap ✓ to check off', 'แตะ ✓ เพื่อเช็กเสร็จ')}</span>
          )}
        </p>
      </div>
    );
  }
);
