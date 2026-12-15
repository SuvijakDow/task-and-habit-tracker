import { useEffect, useMemo, useState, memo } from 'react';
import { DailyHabit, getTaskLinkChips } from '@/types';
import { Activity, Calendar, Check, Clock, Flame, Pencil, Trash2 } from 'lucide-react';
import { getHabitColorHex, hexToRgba } from '@/utils/colorUtils';
import {
  getHabitTimeSlotsForDay,
  sortHabitsByTodaySchedule,
} from '@/utils/habitSchedule';
import { calculateStreak } from '@/utils/habitStats';
import { TaskSmartChip } from '@/components/tasks/TaskSmartChip';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useLanguage } from '@/context/LanguageContext';
import { formatScheduledDaysLocalized } from '@/i18n';

interface Props {
  habits: DailyHabit[];
  allHabits?: DailyHabit[];
  todayDate: string;
  todayDayIndex: number;
  onToggleCompletion: (habitId: string, isCompletedToday: boolean) => void;
  onProgressChange?: (habitId: string, value: number) => void;
  onEdit: (habit: DailyHabit) => void;
  onDelete: (habitId: string) => void;
  onBulkDelete?: (habitIds: string[]) => Promise<void>;
}

const HabitsTable = memo(function HabitsTable({
  habits,
  allHabits,
  todayDate,
  todayDayIndex,
  onToggleCompletion,
  onProgressChange,
  onEdit,
  onDelete,
  onBulkDelete,
}: Props) {
  const { lang, t, pick } = useLanguage();
  const colorReferenceHabits = allHabits ?? habits;
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [expandedLinkHabitIds, setExpandedLinkHabitIds] = useState<Set<string>>(new Set());
  const [isBulkRunning, setIsBulkRunning] = useState(false);
  const [isBulkDeleteConfirmOpen, setIsBulkDeleteConfirmOpen] = useState(false);

  useEffect(() => {
    setSelectedIds((prev) => {
      const existing = new Set(habits.map((h) => h.id));
      const next = new Set<string>();
      prev.forEach((id) => {
        if (existing.has(id)) next.add(id);
      });
      return next;
    });
  }, [habits]);

  useEffect(() => {
    if (selectedIds.size === 0) {
      setIsBulkDeleteConfirmOpen(false);
    }
  }, [selectedIds]);

  const allIds = useMemo(() => habits.map((h) => h.id), [habits]);
  const allSelected = allIds.length > 0 && allIds.every((id) => selectedIds.has(id));

  const toggleSelected = (habitId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(habitId)) next.delete(habitId);
      else next.add(habitId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        allIds.forEach((id) => next.delete(id));
      } else {
        allIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const runBulkDelete = async () => {
    try {
      setIsBulkRunning(true);
      if (onBulkDelete) {
        await onBulkDelete(Array.from(selectedIds));
      }
      setSelectedIds(new Set());
      setIsBulkDeleteConfirmOpen(false);
    } finally {
      setIsBulkRunning(false);
    }
  };

  const todayHabits = useMemo(
    () =>
      sortHabitsByTodaySchedule(
        habits.filter(
          (h) => !h.notScheduledDates?.includes(todayDate) && h.scheduledDays.includes(todayDayIndex)
        ),
        todayDayIndex
      ),
    [habits, todayDate, todayDayIndex]
  );

  const otherHabits = useMemo(
    () =>
      sortHabitsByTodaySchedule(
        habits.filter(
          (h) => h.notScheduledDates?.includes(todayDate) || !h.scheduledDays.includes(todayDayIndex)
        ),
        todayDayIndex
      ),
    [habits, todayDate, todayDayIndex]
  );

  const renderTable = (
    sectionTitle: string,
    icon: React.ReactNode,
    habitsList: DailyHabit[],
    theme: 'pink' | 'purple'
  ) => {
    const isPink = theme === 'pink';
    const headerBgClass = isPink
      ? 'bg-gradient-to-r from-purple-700 via-fuchsia-600 to-pink-500 text-white'
      : 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white';
    const containerBorderClass = isPink
      ? 'border border-purple-200/90 rounded-2xl overflow-hidden bg-white shadow-sm'
      : 'border border-purple-200/80 rounded-2xl overflow-hidden bg-white shadow-sm';

    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h3
            className={`text-xs sm:text-sm font-extrabold flex items-center gap-2 ${
              isPink ? 'text-purple-950' : 'text-slate-700'
            }`}
          >
            {icon}
            {sectionTitle}
            <span
              className={`px-2 py-0.5 text-xs font-bold rounded-full border ${
                isPink
                  ? 'bg-purple-100 text-purple-800 border-purple-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {habitsList.length}
            </span>
          </h3>
        </div>

        <div className={containerBorderClass}>
          <div className="overflow-x-auto">
            <table className="min-w-[700px] w-full text-sm">
              <thead className={headerBgClass}>
                <tr>
                  <th className="px-3.5 py-3 text-center font-bold whitespace-nowrap w-px border-r border-white/25">
                    {t.habits.done}
                  </th>
                  <th className="px-3.5 py-3 text-left font-bold w-full min-w-[220px] border-r border-white/15">
                    {pick('Habit Title', 'ชื่อกิจวัตร')}
                  </th>
                  <th className="px-3.5 py-3 text-center font-bold whitespace-nowrap w-px border-r border-white/15">
                    {pick('Schedule', 'วันที่ทำ')}
                  </th>
                  <th className="px-3.5 py-3 text-center font-bold whitespace-nowrap w-px border-r border-white/15">
                    {pick('Time', 'เวลา')}
                  </th>
                  <th className="px-3.5 py-3 text-center font-bold whitespace-nowrap w-px border-r border-white/15">
                    {t.analytics.streak}
                  </th>
                  <th className="px-3.5 py-3 text-center font-bold whitespace-nowrap w-px">
                    {pick('Actions', 'จัดการ')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {habitsList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-gray-500 text-xs">
                      {pick('No habits in this section.', 'ไม่มีกิจวัตรในส่วนนี้')}
                    </td>
                  </tr>
                ) : (
                  habitsList.map((habit) => {
                    const isCompletedToday =
                      habit.completedDates.includes(todayDate) ||
                      Boolean(
                        habit.targetValue &&
                          habit.targetValue > 0 &&
                          (habit.dailyProgress?.[todayDate] || 0) >= habit.targetValue
                      );
                    const streak = calculateStreak(
                      habit.completedDates || [],
                      habit.scheduledDays,
                      habit.targetValue,
                      habit.dailyProgress,
                      habit.notScheduledDates,
                      habit.dailyTargets
                    );
                    const isSelected = selectedIds.has(habit.id);
                    const isDueToday =
                      !habit.notScheduledDates?.includes(todayDate) &&
                      habit.scheduledDays.includes(todayDayIndex);
                    const colorHex = getHabitColorHex(habit, colorReferenceHabits);

                    const rowBgClass = isSelected
                      ? 'bg-purple-100/80 hover:bg-purple-100'
                      : isCompletedToday
                      ? 'bg-emerald-50/45 hover:bg-emerald-50/75'
                      : 'hover:bg-purple-50/40';

                    const todaySlots = isDueToday ? getHabitTimeSlotsForDay(habit, todayDayIndex) : [];
                    const hasCustomSchedule = Boolean(
                      habit.customSchedule && Object.keys(habit.customSchedule).length > 0
                    );

                    return (
                      <tr
                        key={habit.id}
                        className={`border-t border-purple-100/75 last:border-b transition-colors ${rowBgClass}`}
                      >
                        {/* Done Checkbox */}
                        <td className="px-3.5 py-3 align-middle text-center whitespace-nowrap border-r border-purple-100">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isCompletedToday}
                            aria-label={`Mark ${habit.title} as ${
                              isCompletedToday ? 'incomplete' : 'completed'
                            }`}
                            onClick={() => onToggleCompletion(habit.id, isCompletedToday)}
                            className={`mx-auto h-6 w-6 rounded-lg border-2 transition-all duration-200 flex items-center justify-center shadow-2xs active:scale-90 ${
                              isCompletedToday
                                ? 'bg-gradient-to-br from-emerald-500 to-teal-500 border-transparent text-white shadow-sm shadow-emerald-500/25'
                                : 'bg-purple-50/90 border-purple-300 text-transparent hover:border-purple-500 hover:bg-purple-100'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          </button>
                        </td>

                        {/* Title + Target Progress */}
                        <td className="px-3.5 py-3 align-middle min-w-[220px] border-r border-purple-100/70">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: colorHex }}
                            />
                            <span
                              className={`font-bold break-words ${
                                isCompletedToday ? 'line-through text-slate-400' : 'text-slate-900'
                              }`}
                            >
                              {habit.title}
                            </span>
                            {(() => {
                              const chips = getTaskLinkChips(habit);
                              if (chips.length === 0) return null;
                              const isLinksExpanded = expandedLinkHabitIds.has(habit.id);
                              const visibleChips = isLinksExpanded ? chips : chips.slice(0, 1);
                              return (
                                <>
                                  {visibleChips.map((chip, idx) => (
                                    <TaskSmartChip key={`${chip.url}-${idx}`} chip={chip} />
                                  ))}
                                  {chips.length > 1 && (
                                    <button
                                      type="button"
                                      data-sound="switch"
                                      onClick={() =>
                                        setExpandedLinkHabitIds((prev) => {
                                          const next = new Set(prev);
                                          if (next.has(habit.id)) next.delete(habit.id);
                                          else next.add(habit.id);
                                          return next;
                                        })
                                      }
                                      className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition"
                                    >
                                      {isLinksExpanded ? pick('Less', 'ย่อ') : `+${chips.length - 1}`}
                                    </button>
                                  )}
                                </>
                              );
                            })()}
                          </div>

                          {habit.targetValue &&
                            habit.targetValue > 0 &&
                            (() => {
                              const currentProgress =
                                habit.dailyProgress?.[todayDate] ??
                                (isCompletedToday ? habit.targetValue : 0);
                              const target = habit.targetValue;
                              const percent = Math.min(
                                100,
                                Math.round((currentProgress / target) * 100)
                              );

                              return (
                                <div className="flex items-center gap-1.5 mt-1.5 p-1 rounded-lg bg-purple-50/70 border border-purple-100/90">
                                  <div className="inline-flex items-center gap-1 bg-white border border-purple-200/90 rounded-md p-0.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onProgressChange?.(habit.id, currentProgress - 1)
                                      }
                                      className="w-5 h-5 rounded bg-purple-100/80 text-purple-800 font-bold hover:bg-purple-200 flex items-center justify-center text-xs transition disabled:opacity-40"
                                      disabled={currentProgress <= 0}
                                    >
                                      −
                                    </button>
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      pattern="[0-9]*"
                                      value={currentProgress === 0 ? '' : currentProgress}
                                      placeholder="0"
                                      onChange={(e) => {
                                        const raw = e.target.value.replace(/[^0-9]/g, '');
                                        if (raw === '') {
                                          onProgressChange?.(habit.id, 0);
                                        } else {
                                          const parsed = parseInt(raw, 10);
                                          const val = Math.min(target, Math.max(0, parsed));
                                          onProgressChange?.(habit.id, val);
                                        }
                                      }}
                                      onClick={(e) => e.stopPropagation()}
                                      className="h-5 text-center text-[11px] font-bold text-purple-900 bg-purple-50/90 rounded border border-purple-200/80 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-400 px-1"
                                      style={{
                                        width: `${Math.max(
                                          2.2,
                                          String(currentProgress).length + 1.5
                                        )}ch`,
                                      }}
                                    />
                                    <span className="text-[11px] font-bold text-purple-900 whitespace-nowrap pl-0.5 pr-1">
                                      / {target} {habit.targetUnit || ''}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onProgressChange?.(habit.id, currentProgress + 1)
                                      }
                                      className="w-5 h-5 rounded bg-gradient-to-r from-purple-600 to-pink-500 text-white font-bold hover:opacity-90 flex items-center justify-center text-xs transition disabled:opacity-40"
                                      disabled={currentProgress >= target}
                                    >
                                      +
                                    </button>
                                  </div>

                                  <div className="flex-1 h-1.5 bg-purple-200/70 rounded-full overflow-hidden min-w-[30px]">
                                    <div
                                      className={`h-full rounded-full transition-all duration-300 ${
                                        percent >= 100
                                          ? 'bg-emerald-500'
                                          : 'bg-gradient-to-r from-purple-500 via-pink-500 to-amber-400'
                                      }`}
                                      style={{ width: `${percent}%` }}
                                    />
                                  </div>

                                  <span className="text-[10px] font-black text-purple-800 shrink-0">
                                    {percent}%
                                  </span>
                                </div>
                              );
                            })()}
                        </td>

                        {/* Schedule */}
                        <td className="px-3.5 py-3 align-middle whitespace-nowrap border-r border-purple-100/70 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 border border-slate-200 text-slate-700">
                            {formatScheduledDaysLocalized(habit.scheduledDays, lang)}
                          </span>
                        </td>

                        {/* Time */}
                        <td className="px-3.5 py-3 align-middle whitespace-nowrap border-r border-purple-100/70 text-center">
                          {isDueToday && todaySlots.length > 0 ? (
                            <div className="flex flex-col items-center gap-1">
                              {todaySlots.map((slot, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold border whitespace-nowrap"
                                  style={{
                                    backgroundColor: hexToRgba(colorHex, 0.18),
                                    borderColor: hexToRgba(colorHex, 0.45),
                                    color: 'var(--text-primary, #1e1b4b)',
                                  }}
                                >
                                  <Clock className="w-3 h-3" style={{ color: colorHex }} />
                                  <span>
                                    {slot.startTime}–{slot.endTime}
                                  </span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold border whitespace-nowrap"
                              style={{
                                backgroundColor: hexToRgba(colorHex, 0.16),
                                borderColor: hexToRgba(colorHex, 0.4),
                                color: 'var(--text-primary, #1e1b4b)',
                              }}
                            >
                              <Clock className="w-3 h-3" style={{ color: colorHex }} />
                              <span>
                                {hasCustomSchedule
                                  ? t.habits.flexibleTimes
                                  : `${habit.startTime}–${habit.endTime}`}
                              </span>
                            </span>
                          )}
                        </td>

                        {/* Real Streak */}
                        <td className="px-3.5 py-3 align-middle text-center whitespace-nowrap border-r border-purple-100/70">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-extrabold px-2 py-0.5 rounded-lg border ${
                              streak >= 3
                                ? 'bg-orange-50 text-orange-600 border-orange-200'
                                : streak > 0
                                ? 'bg-pink-50 text-pink-600 border-pink-200'
                                : 'bg-slate-50 text-slate-400 border-slate-200'
                            }`}
                            title={`Current streak: ${streak} days • Total: ${habit.completedDates.length}`}
                          >
                            <Flame
                              className={`h-3.5 w-3.5 ${
                                streak >= 3
                                  ? 'text-orange-500'
                                  : streak > 0
                                  ? 'text-pink-500'
                                  : 'text-slate-300'
                              }`}
                            />
                            {streak}d
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-3.5 py-3 align-middle text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              data-sound="switch"
                              onClick={() => toggleSelected(habit.id)}
                              className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all flex items-center gap-1 ${
                                isSelected
                                  ? 'bg-purple-600 text-white shadow-2xs'
                                  : 'bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200/80'
                              }`}
                            >
                              {isSelected ? (
                                <>
                                  <Check className="w-3 h-3 stroke-[3]" />
                                  <span>{t.common.selected}</span>
                                </>
                              ) : (
                                <span>{pick('Select', 'เลือก')}</span>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => onEdit(habit)}
                              className="h-7 w-7 rounded-lg bg-white hover:bg-purple-50 text-slate-400 hover:text-purple-700 border border-slate-200/80 hover:border-purple-200 transition flex items-center justify-center"
                              title="Edit habit"
                              aria-label={`Edit ${habit.title}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onDelete(habit.id)}
                              className="h-7 w-7 rounded-lg bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200/80 hover:border-rose-200 transition flex items-center justify-center"
                              title="Delete habit"
                              aria-label={`Delete ${habit.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Compact Bulk Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-sound="switch"
            onClick={toggleSelectAll}
            className="px-3 py-1.5 text-xs font-bold rounded-xl bg-white border border-purple-200/90 text-purple-800 hover:bg-purple-50 transition shadow-2xs"
          >
            {allSelected ? pick('Unselect all', 'ยกเลิกทั้งหมด') : pick('Select all shown', 'เลือกทั้งหมด')}
          </button>
          <span className="text-xs text-slate-500 font-semibold">
            {pick(`${selectedIds.size} selected`, `เลือกไว้ ${selectedIds.size} รายการ`)}
          </span>
        </div>

        {selectedIds.size > 0 && (
          <button
            type="button"
            disabled={isBulkRunning}
            onClick={() => setIsBulkDeleteConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 transition shadow-xs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{pick(`Delete selected (${selectedIds.size})`, `ลบที่เลือก (${selectedIds.size})`)}</span>
          </button>
        )}
      </div>

      {/* Table Sections */}
      <div className="space-y-5">
        {renderTable(
          t.habits.todaysScheduled,
          <Activity className="w-4 h-4 text-purple-600" />,
          todayHabits,
          'pink'
        )}

        {otherHabits.length > 0 &&
          renderTable(
            t.habits.scheduledOtherDays,
            <Calendar className="w-4 h-4 text-slate-400" />,
            otherHabits,
            'purple'
          )}
      </div>

      <ConfirmDialog
        isOpen={isBulkDeleteConfirmOpen}
        title={pick('Delete selected habits?', 'ลบกิจวัตรที่เลือกไหม?')}
        description={
          <>
            {pick('Are you sure you want to permanently delete ', 'ต้องการลบกิจวัตรที่เลือกไว้ทั้งหมด ')}
            <strong>{selectedIds.size}</strong>
            {pick(' selected habit(s)? All tracking history will be lost.', ' รายการใช่ไหม? (กิจวัตรที่ใช้ร่วมหลาย Routine จะถูกนำออกจาก Routine นี้เท่านั้น)')}
          </>
        }
        confirmLabel={t.common.delete}
        loadingLabel={t.common.deleting}
        isLoading={isBulkRunning}
        tone="danger"
        icon={<Trash2 className="h-6 w-6 text-rose-600" />}
        onCancel={() => setIsBulkDeleteConfirmOpen(false)}
        onConfirm={runBulkDelete}
      />
    </div>
  );
});

export default HabitsTable;
