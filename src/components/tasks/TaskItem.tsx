import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignLeft,
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  Link2,
  ListChecks,
  MoreVertical,
  Pencil,
  Star,
  Trash2,
} from 'lucide-react';
import { Category, Task, getTaskLinkChips } from '@/types';
import { getDeadlineStatus } from '@/utils/dateUtils';
import { formatDayMonthYear, formatShortDueDateLocalized } from '@/i18n';
import { useLanguage } from '@/context/LanguageContext';
import {
  getEarliestIncompleteSubtask,
  getEffectiveTaskDueDate,
  sortSubtasksByDueDate,
} from '@/utils/taskUtils';
import { hexToRgba } from '@/utils/colorUtils';
import { resolveCategoryDisplay } from '@/utils/categoryUtils';
import { LinkChipsRow, TaskSmartChip } from '@/components/tasks/TaskSmartChip';
import { NextSubtaskBadge, SubtaskDateControl } from '@/components/tasks/SubtaskDateControl';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { useModalTransition } from '@/hooks/useModalTransition';

export interface TaskItemProps {
  task: Task;
  matchedCategory?: Category;
  onToggleCompletion: (taskId: string, currentStatus: boolean) => void;
  onToggleStar?: (taskId: string, currentStarred: boolean) => void;
  onToggleSubtask?: (taskId: string, subtaskId: string) => void;
  onUpdateSubtaskDueDate?: (taskId: string, subtaskId: string, dueDate: string | null) => void;
  onDelete: (taskId: string) => void;
  onEdit: (task: Task) => void;
  onDuplicate: (task: Task) => void;
  isToggling: boolean;
}

export const TaskItem = React.memo(function TaskItem({
  task,
  matchedCategory,
  onToggleCompletion,
  onToggleStar,
  onToggleSubtask,
  onUpdateSubtaskDueDate,
  onDelete,
  onEdit,
  onDuplicate,
  isToggling,
}: TaskItemProps) {
  const { lang, t, pick } = useLanguage();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDetailExpanded, setIsDetailExpanded] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [mobileMenuPos, setMobileMenuPos] = useState<{
    top: number;
    right: number;
    openUpward: boolean;
  } | null>(null);
  const mobileMenuBtnRef = useRef<HTMLButtonElement>(null);
  const mobileMenuPortalRef = useRef<HTMLDivElement>(null);
  const mobileMenuTransition = useModalTransition(isMobileMenuOpen, 150);

  const handleToggleMobileMenu = () => {
    if (isMobileMenuOpen) {
      setIsMobileMenuOpen(false);
      return;
    }
    const btn = mobileMenuBtnRef.current;
    if (btn) {
      const rect = btn.getBoundingClientRect();
      const estimatedMenuHeight = 132;
      const openUpward =
        window.innerHeight - rect.bottom < estimatedMenuHeight + 16 &&
        rect.top > estimatedMenuHeight + 16;
      setMobileMenuPos({
        top: openUpward ? rect.top - 6 : rect.bottom + 6,
        right: Math.max(8, window.innerWidth - rect.right),
        openUpward,
      });
    }
    setIsMobileMenuOpen(true);
  };

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        mobileMenuBtnRef.current?.contains(target) ||
        mobileMenuPortalRef.current?.contains(target)
      ) {
        return;
      }
      setIsMobileMenuOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileMenuOpen(false);
    };
    const handleDismissOnMove = () => setIsMobileMenuOpen(false);

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleDismissOnMove, true);
    window.addEventListener('resize', handleDismissOnMove);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleDismissOnMove, true);
      window.removeEventListener('resize', handleDismissOnMove);
    };
  }, [isMobileMenuOpen]);

  const { categoryName, categoryColor, categoryTextColor } = resolveCategoryDisplay(
    matchedCategory,
    task.category
  );

  const subtasks = task.subtasks || [];
  const linkChips = useMemo(() => getTaskLinkChips(task), [task]);
  const sortedSubtasks = useMemo(() => sortSubtasksByDueDate(subtasks), [subtasks]);
  const earliestIncompleteSubtask = useMemo(() => getEarliestIncompleteSubtask(task), [task]);
  const totalSubtasks = subtasks.length;
  const completedSubtasks = subtasks.filter((s) => s.isCompleted).length;
  const progressPercent =
    totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;

  const effectiveDueDate = getEffectiveTaskDueDate(task);
  const effectiveDeadlineStatus = getDeadlineStatus(effectiveDueDate, lang);
  const mainDeadlineStatus = task.dueDate ? getDeadlineStatus(task.dueDate, lang) : null;
  const deadlineType =
    !task.isCompleted && effectiveDeadlineStatus ? effectiveDeadlineStatus.type : 'normal';

  let borderStyleClass = task.isCompleted
    ? 'border border-emerald-200/80 bg-emerald-50/35'
    : 'border border-purple-200/75 bg-white/95 hover:border-purple-300';
  if (deadlineType === 'overdue') {
    borderStyleClass =
      'border-2 border-rose-500/90 bg-white/95 shadow-[0_4px_20px_rgba(244,63,94,0.12)]';
  } else if (deadlineType === 'today') {
    borderStyleClass =
      'border-2 border-amber-400/95 bg-white/95 shadow-[0_4px_20px_rgba(245,158,11,0.12)]';
  }

  return (
    <div
      data-task-card-id={task.id}
      className={`perf-list-item group glass-card relative w-full max-w-full min-w-0 overflow-hidden rounded-2xl ${borderStyleClass} ${
        task.isCompleted ? 'opacity-85' : ''
      } transition-[box-shadow,opacity,border-color] duration-150 sm:hover:shadow-md`}
    >
      {/* Left Category Accent Bar */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1.5 transition-colors duration-200"
        style={{ backgroundColor: task.isCompleted ? '#10b981' : categoryColor }}
      />

      <div className="pl-3.5 pr-2.5 sm:pl-5 sm:pr-4 py-2.5 sm:py-3.5 min-w-0 w-full">
        <div className="flex flex-col gap-1.5 sm:gap-2 min-w-0 w-full">
        {/* Row 1: Checkbox + Single-Line Title (tap on mobile to expand full title, description & full Smart Chip) + Star & Actions */}
        <div
          className={`flex justify-between gap-2 min-w-0 ${
            isDetailExpanded ? 'items-start' : 'items-center'
          } ${task.description ? 'sm:items-start' : 'sm:items-center'}`}
        >
          <div
            className={`flex gap-2.5 min-w-0 flex-1 ${
              isDetailExpanded ? 'items-start' : 'items-center'
            } ${task.description ? 'sm:items-start' : 'sm:items-center'}`}
          >
            <button
              type="button"
              role="checkbox"
              aria-checked={task.isCompleted}
              aria-label={`Mark ${task.title} as ${task.isCompleted ? 'incomplete' : 'completed'}`}
              onClick={() => onToggleCompletion(task.id, task.isCompleted)}
              disabled={isToggling}
              className={`w-6 h-6 sm:w-6 sm:h-6 rounded-xl border-2 transition-[background-color,border-color,box-shadow,transform] duration-200 flex items-center justify-center shrink-0 active:scale-90 ${
                task.isCompleted
                  ? 'check-spring-pop bg-gradient-to-br from-emerald-500 to-teal-500 border-transparent text-white shadow-sm shadow-emerald-500/30'
                  : deadlineType === 'overdue'
                  ? 'bg-rose-50/90 border-rose-400 text-transparent hover:border-rose-500 hover:bg-rose-100'
                  : deadlineType === 'today'
                  ? 'bg-amber-50/90 border-amber-400 text-transparent hover:border-amber-500 hover:bg-amber-100'
                  : 'bg-purple-50/90 border-purple-300 text-transparent hover:border-purple-500 hover:bg-purple-100'
              } ${isToggling ? 'opacity-60' : ''}`}
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </button>

            <div
              className="min-w-0 flex-1 cursor-pointer sm:cursor-default"
              onClick={() => setIsDetailExpanded((prev) => !prev)}
            >
              <h3
                className={`text-sm sm:text-base font-extrabold tracking-tight leading-snug ${
                  isDetailExpanded
                    ? 'whitespace-normal break-words'
                    : 'truncate sm:whitespace-normal sm:break-words'
                } ${task.isCompleted ? 'line-through text-slate-500' : 'text-slate-900'}`}
                title={task.title}
              >
                {task.title}
              </h3>

              {task.description && (
                <p
                  className={`hidden sm:block mt-0.5 text-[13px] text-slate-500 break-words leading-snug line-clamp-2 ${
                    task.isCompleted ? 'opacity-65' : ''
                  }`}
                  title={task.description}
                >
                  {task.description}
                </p>
              )}
            </div>
          </div>

          {/* Right Cluster: Star + Actions */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            {onToggleStar && (
              <button
                type="button"
                onClick={() => onToggleStar(task.id, Boolean(task.isStarred))}
                className={`h-7 w-7 rounded-xl transition-colors active:scale-90 flex items-center justify-center shrink-0 ${
                  task.isStarred
                    ? 'bg-amber-100/90 text-amber-500 border border-amber-300/90'
                    : 'text-slate-300 hover:text-amber-500 hover:bg-amber-50'
                }`}
                title={task.isStarred ? t.tasks.unstarTask : t.tasks.starTask}
                aria-label={task.isStarred ? `${t.tasks.unstarTask} ${task.title}` : `${t.tasks.starTask} ${task.title}`}
              >
                <Star
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                    task.isStarred ? 'star-spring-pop fill-amber-400 text-amber-500' : ''
                  }`}
                />
              </button>
            )}

            {/* Desktop Action Buttons */}
            <div className="hidden sm:flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => onEdit(task)}
                className="h-7 w-7 rounded-xl text-slate-400 hover:text-purple-700 hover:bg-purple-50 transition flex items-center justify-center"
                title={t.tasks.editTask}
                aria-label={`${t.common.edit} ${task.title}`}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDuplicate(task)}
                className="h-7 w-7 rounded-xl text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition flex items-center justify-center"
                title={t.tasks.duplicateTask}
                aria-label={`${t.tasks.duplicateTask} ${task.title}`}
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(task.id)}
                className="h-7 w-7 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition flex items-center justify-center"
                title={t.common.delete}
                aria-label={`${t.common.delete} ${task.title}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Mobile 3-Dots Action Menu (rendered via Portal so card overflow-hidden never clips it) */}
            <div className="relative sm:hidden shrink-0">
              <button
                ref={mobileMenuBtnRef}
                type="button"
                onClick={handleToggleMobileMenu}
                aria-expanded={isMobileMenuOpen}
                aria-haspopup="menu"
                className="h-7 w-7 rounded-xl hover:bg-purple-100/70 text-slate-400 hover:text-purple-700 transition flex items-center justify-center"
                title="More actions"
                aria-label="More actions"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {mobileMenuTransition.shouldRender &&
                mobileMenuPos &&
                createPortal(
                  <div
                    ref={mobileMenuPortalRef}
                    style={{
                      position: 'fixed',
                      top: `${mobileMenuPos.top}px`,
                      right: `${mobileMenuPos.right}px`,
                      transform: mobileMenuPos.openUpward ? 'translateY(-100%)' : undefined,
                      zIndex: 9990,
                    }}
                  >
                    <div
                      role="menu"
                      className={`${mobileMenuTransition.panelClass} w-36 rounded-xl bg-white border border-purple-200 shadow-xl py-1 text-xs overflow-hidden`}
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          onEdit(task);
                        }}
                        className="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 hover:bg-purple-50 hover:text-purple-700 font-semibold transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5 text-purple-600" />
                        <span>{t.common.edit}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          onDuplicate(task);
                        }}
                        className="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 hover:bg-purple-50 hover:text-purple-700 font-semibold transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5 text-indigo-500" />
                        <span>{t.calendar.duplicate}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          onDelete(task.id);
                        }}
                        className="w-full px-3 py-2 text-left flex items-center gap-2 text-rose-600 hover:bg-rose-50 font-semibold transition-colors border-t border-slate-100"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                        <span>{t.common.delete}</span>
                      </button>
                    </div>
                  </div>,
                  document.body
                )}
            </div>
          </div>
        </div>

        {/* Row 2: Optically aligned with Title text (pl-[28px] mobile / sm:pl-[30px] desktop) */}
        <div className="flex flex-wrap items-center gap-1.5 pl-[28px] sm:pl-[30px] min-w-0 w-full">
          <span
            className="inline-flex items-center text-[10.5px] sm:text-xs font-bold px-2 py-0.5 rounded-lg border shrink-0 whitespace-nowrap"
            style={{
              backgroundColor: hexToRgba(categoryColor, 0.24),
              color: categoryTextColor,
              borderColor: hexToRgba(categoryColor, 0.58),
            }}
          >
            {categoryName}
          </span>

          {/* Unified Smart Deadline Pill */}
          {task.dueDate &&
            (task.isCompleted ? (
              <span
                className="inline-flex items-center gap-1 text-[10.5px] sm:text-xs font-semibold px-2 py-0.5 rounded-lg bg-slate-100/90 text-slate-500 border border-slate-200/80 whitespace-nowrap shrink-0"
                title={pick(
                  `Completed • Due was ${formatDayMonthYear(task.dueDate, lang)}`,
                  `เสร็จแล้ว • กำหนดส่ง ${formatDayMonthYear(task.dueDate, lang)}`
                )}
              >
                <CalendarDays className="w-3 h-3 text-slate-400 shrink-0" />
                <span>{formatShortDueDateLocalized(task.dueDate, lang)}</span>
              </span>
            ) : mainDeadlineStatus ? (
              <span
                className={`inline-flex items-center gap-1 text-[10.5px] sm:text-xs font-bold px-2 py-0.5 rounded-lg border whitespace-nowrap shrink-0 ${mainDeadlineStatus.className}`}
                title={`${formatDayMonthYear(task.dueDate, lang)} • ${mainDeadlineStatus.text}`}
              >
                <CalendarDays className="w-3 h-3 shrink-0 opacity-85" />
                <span>
                  {mainDeadlineStatus.type === 'today'
                    ? t.tasks.dueToday
                    : `${formatShortDueDateLocalized(task.dueDate, lang)} · ${mainDeadlineStatus.shortText}`}
                </span>
              </span>
            ) : null)}

          {totalSubtasks > 0 && (
            <button
              type="button"
              data-sound="switch"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-expanded={isExpanded}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 rounded-lg text-[10.5px] sm:text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200/80 hover:bg-purple-100 transition cursor-pointer shrink-0"
            >
              <ListChecks className="w-3.5 h-3.5 text-purple-600 shrink-0" />
              <span>
                {completedSubtasks}/{totalSubtasks}
              </span>
              <div className="w-6 sm:w-12 h-1.5 bg-purple-200/80 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    progressPercent >= 100
                      ? 'bg-emerald-500'
                      : 'bg-gradient-to-r from-pink-500 to-purple-600'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-purple-500 transition-transform duration-200 ${
                  isExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>
          )}

          {linkChips.length > 0 && (
            <LinkChipsRow
              chips={linkChips}
              mode="responsive"
              isExpanded={isDetailExpanded}
              onToggleExpand={() => setIsDetailExpanded((prev) => !prev)}
            />
          )}

          {task.description && (
            <button
              type="button"
              data-sound="switch"
              onClick={() => setIsDetailExpanded((prev) => !prev)}
              aria-expanded={isDetailExpanded}
              title={pick('Show task notes', 'ดูรายละเอียดเพิ่มเติม')}
              className={`sm:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10.5px] font-bold transition shrink-0 ${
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

          {!task.isCompleted && earliestIncompleteSubtask?.dueDate && (
            <NextSubtaskBadge
              subtask={earliestIncompleteSubtask}
              onClick={() => setIsExpanded((prev) => !prev)}
            />
          )}
        </div>
        </div>

        {/* Tap-to-Expand Detail Drawer (Mobile: Notes + All Links | Desktop: Extra Links when 2+ attached) */}
        {(task.description || linkChips.length > 0) && (
          <div
            className={`${
              linkChips.length >= 2 ? '' : 'sm:hidden'
            } pl-[28px] sm:pl-[30px] min-w-0`}
          >
            <SmoothCollapse isOpen={isDetailExpanded} unmountOnExit durationMs={220}>
              <div className="mt-2 rounded-2xl bg-purple-50/75 border border-purple-200/80 px-3 py-2.5 space-y-2.5">
                {task.description && (
                  <div className="sm:hidden space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-purple-700/85">
                      <AlignLeft className="w-3 h-3 shrink-0" />
                      <span>{pick('Notes', 'รายละเอียดเพิ่มเติม')}</span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line break-words">
                      {task.description}
                    </p>
                  </div>
                )}

                {linkChips.length > 0 && (
                  <div
                    className={`space-y-1.5 ${
                      task.description ? 'pt-2 sm:pt-0 border-t sm:border-t-0 border-purple-200/65' : ''
                    } ${linkChips.length === 1 ? 'sm:hidden' : ''}`}
                  >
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
                )}
              </div>
            </SmoothCollapse>
          </div>
        )}

        {/* Expandable Subtask Checklist Box (zero ghost padding when closed) */}
        {totalSubtasks > 0 && (
          <SmoothCollapse isOpen={isExpanded}>
            <div className="mt-2.5 sm:ml-[30px] p-3 sm:p-3.5 rounded-2xl bg-purple-50/80 border border-purple-200/85 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-purple-900 px-0.5 pb-1.5 border-b border-purple-200/70">
                <span className="flex items-center gap-1.5">
                  <ListChecks className="w-3.5 h-3.5 text-purple-700" />
                  <span>{pick('Subtasks Progress', 'ความคืบหน้างานย่อย')}</span>
                </span>
                <span className="font-extrabold text-purple-700 bg-white border border-purple-200 px-2 py-0.5 rounded-full text-[10.5px]">
                  {completedSubtasks}/{totalSubtasks} ({progressPercent}%)
                </span>
              </div>

              <div className="space-y-1.5">
                {sortedSubtasks.map((st) => {
                  const isNextUp =
                    !task.isCompleted &&
                    !st.isCompleted &&
                    earliestIncompleteSubtask?.id === st.id &&
                    Boolean(st.dueDate);
                  return (
                    <div
                      key={st.id}
                      onClick={() => onToggleSubtask?.(task.id, st.id)}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white hover:bg-purple-50/40 border transition cursor-pointer shadow-2xs group/st ${
                        isNextUp
                          ? 'border-purple-300 ring-1 ring-purple-200/60'
                          : 'border-purple-100/90'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={st.isCompleted}
                          className={`h-4.5 w-4.5 rounded-md border-2 transition duration-150 flex items-center justify-center shrink-0 active:scale-90 ${
                            st.isCompleted
                              ? 'check-spring-pop bg-gradient-to-br from-emerald-500 to-teal-500 border-transparent text-white'
                              : 'bg-purple-50 border-purple-300 text-transparent group-hover/st:border-purple-500'
                          }`}
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </button>
                        <span
                          className={`text-xs sm:text-sm break-words flex-1 min-w-0 ${
                            st.isCompleted
                              ? 'line-through text-slate-400'
                              : 'text-slate-800 font-semibold'
                          }`}
                        >
                          {st.title}
                        </span>
                      </div>

                      <SubtaskDateControl
                        variant="checklist"
                        dueDate={st.dueDate}
                        isCompleted={st.isCompleted}
                        onChange={(newDate) => onUpdateSubtaskDueDate?.(task.id, st.id, newDate)}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </SmoothCollapse>
        )}
      </div>
    </div>
  );
});
