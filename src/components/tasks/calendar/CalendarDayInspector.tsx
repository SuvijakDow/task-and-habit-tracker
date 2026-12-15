import React, { useState } from 'react';
import {
  AlignLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  CornerDownRight,
  GripVertical,
  Link2,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { Task, getTaskLinkChips } from '@/types';
import { getDeadlineStatus } from '@/utils/dateUtils';
import { hexToRgba } from '@/utils/colorUtils';
import { LinkChipsRow, TaskSmartChip } from '@/components/tasks/TaskSmartChip';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { CalendarDeadlineItem, NearbyDeadlineDay } from './calendarTypes';
import { useLanguage } from '@/context/LanguageContext';
import { formatDayMonth, formatDayMonthYear, formatWeekdayDayMonth, formatWeekdayDayMonthYear } from '@/i18n';

interface CalendarDayInspectorProps {
  selectedDate: Date;
  selectedDateKey: string;
  todayKey: string;
  selectedDayItems: CalendarDeadlineItem[];
  nearbyDeadlineDays: NearbyDeadlineDay[];
  togglingTaskId: string | null;
  draggingItemId?: string | null;
  onSelectDay: (day: Date) => void;
  onToggleItem: (item: CalendarDeadlineItem) => void;
  onEditTask: (task: Task) => void;
  onRequestDeleteItem: (item: CalendarDeadlineItem) => void;
  onAddTaskForDate: (dateStr: string) => void;
  onStartItemDrag?: (item: CalendarDeadlineItem, e: React.PointerEvent) => void;
}

export const CalendarDayInspector: React.FC<CalendarDayInspectorProps> = ({
  selectedDate,
  selectedDateKey,
  todayKey,
  selectedDayItems,
  nearbyDeadlineDays,
  togglingTaskId,
  draggingItemId = null,
  onSelectDay,
  onToggleItem,
  onEditTask,
  onRequestDeleteItem,
  onAddTaskForDate,
  onStartItemDrag,
}) => {
  const { lang, t, pick } = useLanguage();
  const [expandedItemIds, setExpandedItemIds] = useState<Set<string>>(new Set());
  const selectedDateStatus = getDeadlineStatus(selectedDate, lang);

  const toggleExpandItem = (id: string) => {
    setExpandedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="flex-1 lg:flex-none w-full lg:w-80 xl:w-96 border-t-2 lg:border-t-0 lg:border-l-2 border-purple-300/75 bg-white flex flex-col lg:min-h-0 lg:overflow-hidden shrink-0">
      {/* Selected Date Header */}
      <div
        className={`p-3.5 sm:p-4 border-b flex items-center justify-between gap-2 shrink-0 ${
          selectedDateKey === todayKey && selectedDayItems.some((i) => !i.isCompleted)
            ? 'bg-gradient-to-r from-amber-100/90 via-amber-50 to-amber-100/60 border-amber-300/80'
            : selectedDateKey < todayKey && selectedDayItems.some((i) => !i.isCompleted)
            ? 'bg-gradient-to-r from-rose-100/85 to-pink-100/70 border-rose-300/80'
            : selectedDayItems.length > 0 && selectedDayItems.every((i) => i.isCompleted)
            ? 'bg-gradient-to-r from-emerald-100/80 via-emerald-50 to-teal-50/80 border-emerald-300/80'
            : 'bg-gradient-to-r from-purple-100/90 via-indigo-50/90 to-pink-100/75 border-purple-200/95'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm sm:text-base font-extrabold text-gray-900 truncate">
              {formatWeekdayDayMonthYear(selectedDate, lang)}
            </h3>
            {selectedDateStatus && (
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                  selectedDateStatus.type === 'today'
                    ? 'bg-amber-400 text-purple-950 border-amber-500'
                    : selectedDateStatus.type === 'overdue'
                    ? 'bg-rose-100 text-rose-700 border-rose-300'
                    : 'bg-indigo-100 text-indigo-800 border-indigo-300'
                }`}
              >
                {selectedDateStatus.type === 'overdue'
                  ? pick(`${Math.abs(selectedDateStatus.diffDays)}d ago`, `${Math.abs(selectedDateStatus.diffDays)} วันที่แล้ว`)
                  : selectedDateStatus.text}
              </span>
            )}
          </div>
          <p className="text-[11px] text-gray-600 font-semibold mt-0.5">
            {selectedDayItems.length === 0
              ? t.calendar.noDeadlinesOnDay
              : pick(
                  `${selectedDayItems.filter((i) => !i.isCompleted).length} pending · ${selectedDayItems.filter((i) => i.isCompleted).length} completed`,
                  `ค้างอยู่ ${selectedDayItems.filter((i) => !i.isCompleted).length} · เสร็จแล้ว ${selectedDayItems.filter((i) => i.isCompleted).length}`
                )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onAddTaskForDate(selectedDateKey)}
          className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white text-xs font-bold shadow-sm transition shrink-0"
          title={pick(`Add task due ${formatDayMonthYear(selectedDate, lang)}`, `เพิ่มงานสำหรับวันที่ ${formatDayMonthYear(selectedDate, lang)}`)}
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>{t.common.add}</span>
        </button>
      </div>

      {/* Selected Day Task List */}
      <div className="flex-1 lg:overflow-y-auto p-3 sm:p-4 space-y-2.5">
        {selectedDayItems.length === 0 ? (
          <div className="py-6 sm:py-8 px-4 text-center rounded-2xl border-2 border-dashed border-emerald-300/80 bg-gradient-to-br from-emerald-50/55 via-white to-teal-50/55 shadow-2xs">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-sm flex items-center justify-center mx-auto mb-2.5">
              <Sparkles className="w-5 h-5" />
            </div>
            <p className="text-xs sm:text-sm font-extrabold text-emerald-950">{pick('Clear schedule!', 'วันนี้ตารางโล่ง!')}</p>
            <p className="text-[11px] sm:text-xs text-emerald-700/80 font-medium mt-0.5 mb-3">
              {pick(
                `No tasks or subtasks due on ${formatDayMonth(selectedDate, lang)}.`,
                `ไม่มีงานหรืองานย่อยครบกำหนดวันที่ ${formatDayMonth(selectedDate, lang)}`
              )}
            </p>
            <button
              type="button"
              onClick={() => onAddTaskForDate(selectedDateKey)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 text-xs font-bold shadow-2xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.calendar.addTaskOnDay}</span>
            </button>
          </div>
        ) : (
          selectedDayItems.map((item) => {
            const isUpdating = togglingTaskId === item.parentTask.id;
            const isBeingDragged = draggingItemId === item.id;
            const isDetailExpanded = expandedItemIds.has(item.id);
            const hasDescription = item.type === 'task' && Boolean(item.parentTask.description);
            const itemLinkChips = item.type === 'task' ? getTaskLinkChips(item.parentTask) : [];
            const hasLinkChip = itemLinkChips.length > 0;
            return (
              <div
                key={item.id}
                onPointerDown={(e) => onStartItemDrag?.(item, e)}
                className={`group/insp relative overflow-hidden rounded-2xl border transition-[box-shadow,opacity,border-color,transform] shadow-xs select-none cursor-grab active:cursor-grabbing ${
                  isBeingDragged ? 'opacity-40 scale-[0.98] border-dashed' : ''
                } ${
                  item.isCompleted
                    ? 'bg-emerald-50/75 border-emerald-200/95'
                    : 'bg-white border-purple-200 hover:border-purple-400'
                }`}
                title={pick('Hold & drag onto a calendar date to move or duplicate', 'กดค้างแล้วลากไปวางบนวันที่อื่นเพื่อย้ายหรือคัดลอก')}
              >
                {/* Smooth Full-Height Left Accent Bar */}
                <div
                  className="absolute left-0 top-0 bottom-0 w-1.5 transition-colors duration-200"
                  style={{ backgroundColor: item.isCompleted ? '#10b981' : item.categoryColor }}
                />

                <div className="pl-3.5 pr-2.5 py-2.5 min-w-0 w-full">
                  <div className="flex flex-col gap-1.5 min-w-0 w-full">
                    {/* Row 1: Checkbox + Single-Line Title (tap to expand) + Actions */}
                    <div
                      className={`flex justify-between gap-2 min-w-0 ${
                        isDetailExpanded || item.type === 'subtask' ? 'items-start' : 'items-center'
                      }`}
                    >
                      <div
                        className={`flex gap-2.5 min-w-0 flex-1 ${
                          isDetailExpanded || item.type === 'subtask' ? 'items-start' : 'items-center'
                        }`}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={item.isCompleted}
                          disabled={isUpdating}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleItem(item);
                          }}
                          className={`${
                            isDetailExpanded || item.type === 'subtask' ? 'mt-0.5' : ''
                          } h-5 w-5 rounded-lg border-2 flex items-center justify-center shrink-0 transition active:scale-90 ${
                            item.isCompleted
                              ? 'check-spring-pop bg-gradient-to-br from-emerald-500 to-teal-500 border-transparent text-white shadow-2xs'
                              : 'bg-purple-50/80 border-purple-400 text-transparent hover:border-purple-600'
                          } ${isUpdating ? 'opacity-50' : ''}`}
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </button>

                        <div
                          className="min-w-0 flex-1 cursor-pointer"
                          onClick={(e) => {
                            if (isBeingDragged) return;
                            e.stopPropagation();
                            toggleExpandItem(item.id);
                          }}
                        >
                          {item.type === 'subtask' && (
                            <div className="inline-flex items-center gap-1 text-[10px] font-bold text-purple-600 mb-0.5 max-w-full">
                              <CornerDownRight className="w-3 h-3 shrink-0" />
                              <span className="truncate" title={item.parentTask.title}>
                                {item.parentTask.title}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center gap-1.5 min-w-0">
                            {item.isStarred && item.type === 'task' && (
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0" />
                            )}
                            <span
                              className={`text-xs sm:text-sm font-bold leading-snug ${
                                isDetailExpanded ? 'whitespace-normal break-words' : 'truncate'
                              } ${item.isCompleted ? 'line-through text-slate-500' : 'text-slate-900'}`}
                              title={item.title}
                            >
                              {item.title}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <span
                          className="hidden sm:inline-flex h-6 w-4 items-center justify-center text-purple-300 opacity-0 group-hover/insp:opacity-100 transition"
                          aria-hidden="true"
                        >
                          <GripVertical className="w-3.5 h-3.5" />
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditTask(item.parentTask);
                          }}
                          className="h-6 w-6 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 flex items-center justify-center shrink-0 transition"
                          title="Edit task"
                          aria-label={`Edit ${item.parentTask.title}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRequestDeleteItem(item);
                          }}
                          className="h-6 w-6 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center shrink-0 transition"
                          title={item.type === 'subtask' ? 'Delete subtask' : 'Delete task'}
                          aria-label={`Delete ${item.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Row 2: Optically aligned with Title (pl-[26px]) + Compact Icon Smart Chip + Note pill */}
                    <div className="flex flex-wrap items-center gap-1.5 pl-[26px] min-w-0 w-full">
                      <span
                        className="inline-flex items-center text-[10.5px] font-bold px-2 py-0.5 rounded-lg border shrink-0 whitespace-nowrap"
                        style={{
                          backgroundColor: hexToRgba(item.categoryColor, 0.24),
                          color: item.categoryTextColor,
                          borderColor: hexToRgba(item.categoryColor, 0.58),
                        }}
                      >
                        {item.categoryName}
                      </span>

                      {item.type === 'subtask' && (
                        <span className="inline-flex items-center text-[10.5px] font-bold px-2 py-0.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-200/80 shrink-0 whitespace-nowrap">
                          {t.calendar.subtask}
                        </span>
                      )}

                      {item.type === 'task' &&
                        item.parentTask.subtasks &&
                        item.parentTask.subtasks.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-200/80 shrink-0 whitespace-nowrap">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            {item.parentTask.subtasks.filter((s) => s.isCompleted).length}/
                            {item.parentTask.subtasks.length}
                          </span>
                        )}

                      {hasLinkChip && (
                        <LinkChipsRow
                          chips={itemLinkChips}
                          mode="compact"
                          isExpanded={isDetailExpanded}
                          onToggleExpand={() => toggleExpandItem(item.id)}
                        />
                      )}

                      {hasDescription && (
                        <button
                          type="button"
                          data-sound="switch"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleExpandItem(item.id);
                          }}
                          aria-expanded={isDetailExpanded}
                          title={pick('Show task notes', 'ดูรายละเอียดเพิ่มเติม')}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10.5px] font-bold transition shrink-0 ${
                            isDetailExpanded
                              ? 'bg-purple-100 border-purple-300 text-purple-800'
                              : 'bg-slate-100/85 border-slate-200/80 text-slate-600 hover:text-purple-700 hover:bg-purple-50'
                          }`}
                        >
                          <AlignLeft className="w-3 h-3 shrink-0" />
                          <span>{pick('Note', 'โน้ต')}</span>
                          <ChevronDown
                            className={`w-3 h-3 opacity-75 transition-transform duration-200 ${
                              isDetailExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Tap-to-Expand Labelled Detail Drawer (Notes + Full Attached Link, zero ghost padding when closed) */}
                  {(hasDescription || hasLinkChip) && (
                    <div className="pl-[26px] min-w-0">
                      <SmoothCollapse isOpen={isDetailExpanded} unmountOnExit durationMs={220}>
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2 rounded-2xl bg-purple-50/75 border border-purple-200/80 px-3 py-2.5 space-y-2.5"
                        >
                          {hasDescription && (
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-purple-700/85">
                                <AlignLeft className="w-3 h-3 shrink-0" />
                                <span>{pick('Notes', 'รายละเอียดเพิ่มเติม')}</span>
                              </div>
                              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line break-words">
                                {item.parentTask.description}
                              </p>
                            </div>
                          )}

                          {hasLinkChip && (
                            <div
                              className={`space-y-1.5 ${
                                hasDescription ? 'pt-2 border-t border-purple-200/65' : ''
                              }`}
                            >
                              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-purple-700/85">
                                <Link2 className="w-3 h-3 shrink-0" />
                                <span>
                                  {itemLinkChips.length > 1
                                    ? pick(`Attached Links (${itemLinkChips.length})`, `ลิงก์ที่แนบ (${itemLinkChips.length})`)
                                    : pick('Attached Link', 'ลิงก์ที่แนบ')}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                {itemLinkChips.map((chip, idx) => (
                                  <TaskSmartChip
                                    key={`${chip.url}-${idx}`}
                                    chip={chip}
                                    className="!text-xs !py-1 !px-2.5 !rounded-xl max-w-full"
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </SmoothCollapse>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {/* Nearby Deadlines Quick Comparison Strip */}
        {nearbyDeadlineDays.length > 0 && (
          <div className="pt-3 mt-2 border-t border-purple-200">
            <div className="text-[10px] font-bold uppercase tracking-wider text-purple-900/60 mb-2">
              {pick('Nearby Deadlines (±7 days)', 'วันที่มีงานใกล้เคียง (±7 วัน)')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {nearbyDeadlineDays.map((nd) => {
                const isOverdueNear = nd.dateKey < todayKey && nd.pendingCount > 0;
                const isTodayNear = nd.dateKey === todayKey;
                return (
                  <button
                    key={nd.dateKey}
                    type="button"
                    onClick={() => onSelectDay(nd.date)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border shadow-2xs transition hover:scale-[1.02] ${
                      isOverdueNear
                        ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                        : isTodayNear
                        ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                        : nd.pendingCount > 0
                        ? 'bg-purple-50/75 text-purple-900 border-purple-300 hover:bg-purple-100'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                    }`}
                  >
                    <span>{formatWeekdayDayMonth(nd.date, lang)}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                        isOverdueNear
                          ? 'bg-rose-200/70 text-rose-800'
                          : isTodayNear
                          ? 'bg-amber-200/70 text-amber-900'
                          : nd.pendingCount > 0
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-emerald-200/70 text-emerald-800'
                      }`}
                    >
                      {nd.pendingCount > 0 ? nd.pendingCount : `✓${nd.totalCount}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
