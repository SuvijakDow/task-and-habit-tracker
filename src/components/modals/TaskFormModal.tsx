import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ListChecks,
  Plus,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react';
import { Category, Subtask, Task, TaskPreset } from '@/types';
import { DEFAULT_TASK_CATEGORY_NAME } from '@/constants/defaults';
import { formatToDateString, parseToDate, toLocalDate } from '@/utils/dateUtils';
import { findCategoryByTaskValue, getDefaultCategoryValue } from '@/utils/categoryUtils';
import { playCheckSound, playUncheckSound } from '@/utils/audio';
import { CHIP_ICON_OPTIONS, TaskSmartChip, autoDetectLinkChip } from '@/components/tasks/TaskSmartChip';
import { SubtaskDateControl } from '@/components/tasks/SubtaskDateControl';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { useLanguage } from '@/context/LanguageContext';
import { useModalTransition } from '@/hooks/useModalTransition';

export interface TaskFormSubmitData {
  title: string;
  description: string;
  category: string;
  dueDate: Date | null;
  setId: string | undefined;
  subtasks: Subtask[];
  linkChip?: {
    url: string;
    label?: string;
    icon?: string;
  };
}

interface TaskFormModalProps {
  isOpen: boolean;
  mode: 'add' | 'edit';
  initialTask?: Task | null;
  initialDueDate?: string;
  categories: Category[];
  presets: TaskPreset[];
  activePresetId: string;
  onClose: () => void;
  onSubmit: (data: TaskFormSubmitData) => Promise<void>;
}

interface LocalFormState {
  title: string;
  description: string;
  category: string;
  dueDate: string;
  setId: string;
  subtasks: Subtask[];
  linkUrl: string;
  linkLabel: string;
  linkIcon: string;
}

const getOffsetDateString = (daysOffset: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return formatToDateString(date);
};

export const TaskFormModal: React.FC<TaskFormModalProps> = ({
  isOpen,
  mode,
  initialTask,
  initialDueDate = '',
  categories,
  presets,
  activePresetId,
  onClose,
  onSubmit,
}) => {
  const { t, pick } = useLanguage();
  const [formData, setFormData] = useState<LocalFormState>({
    title: '',
    description: '',
    category: DEFAULT_TASK_CATEGORY_NAME,
    dueDate: '',
    setId: '',
    subtasks: [],
    linkUrl: '',
    linkLabel: '',
    linkIcon: 'link',
  });
  const [subtaskInputText, setSubtaskInputText] = useState('');
  const [subtaskInputDueDate, setSubtaskInputDueDate] = useState<string | null>(null);
  const [isLinkExpanded, setIsLinkExpanded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize form cleanly each time the modal opens
  useEffect(() => {
    if (!isOpen) return;

    setError(null);
    setSubtaskInputText('');
    setSubtaskInputDueDate(null);
    setIsSubmitting(false);

    if (mode === 'edit' && initialTask) {
      const matchedCategory = findCategoryByTaskValue(categories, initialTask.category);
      const localDue = toLocalDate(initialTask.dueDate);
      const existingUrl = initialTask.linkChip?.url || '';
      setFormData({
        title: initialTask.title,
        description: initialTask.description || '',
        category: matchedCategory?.id || initialTask.category || getDefaultCategoryValue(categories),
        dueDate: localDue ? formatToDateString(localDue) : '',
        setId: initialTask.setId || presets[0]?.id || activePresetId,
        subtasks: initialTask.subtasks ? initialTask.subtasks.map((st) => ({ ...st })) : [],
        linkUrl: existingUrl,
        linkLabel: initialTask.linkChip?.label || '',
        linkIcon: initialTask.linkChip?.icon || 'link',
      });
      setIsLinkExpanded(Boolean(existingUrl));
    } else {
      setFormData({
        title: '',
        description: '',
        category: getDefaultCategoryValue(categories),
        dueDate: initialDueDate || '',
        setId: activePresetId || presets[0]?.id || '',
        subtasks: [],
        linkUrl: '',
        linkLabel: '',
        linkIcon: 'link',
      });
      setIsLinkExpanded(false);
    }
  }, [isOpen, mode, initialTask, initialDueDate, categories, presets, activePresetId]);

  // Close cleanly on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  const { shouldRender, backdropClass, panelClass } = useModalTransition(isOpen);
  if (!shouldRender) return null;

  const isEdit = mode === 'edit';
  const idPrefix = isEdit ? 'edit-' : '';

  const selectedCategoryObj = findCategoryByTaskValue(categories, formData.category);
  const isEditCategoryMissing =
    isEdit &&
    !!formData.category &&
    !categories.some(
      (category) => category.id === formData.category || category.name === formData.category
    );

  const todayStr = getOffsetDateString(0);
  const tomorrowStr = getOffsetDateString(1);
  const nextWeekStr = getOffsetDateString(7);

  const handleLinkUrlChange = (newUrl: string) => {
    const auto = autoDetectLinkChip(newUrl);
    setFormData((prev) => {
      const shouldAutoIcon = !prev.linkIcon || prev.linkIcon === 'link' || !prev.linkUrl;
      const shouldAutoLabel = !prev.linkLabel;
      return {
        ...prev,
        linkUrl: newUrl,
        linkIcon: shouldAutoIcon ? auto.icon : prev.linkIcon,
        linkLabel: shouldAutoLabel ? auto.suggestedLabel : prev.linkLabel,
      };
    });
  };

  const handleAddSubtask = () => {
    if (!subtaskInputText.trim()) return;
    const newSt: Subtask = {
      id: 'subtask_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      title: subtaskInputText.trim(),
      isCompleted: false,
      ...(subtaskInputDueDate ? { dueDate: subtaskInputDueDate } : {}),
    };
    setFormData((prev) => ({
      ...prev,
      subtasks: [...prev.subtasks, newSt],
    }));
    setSubtaskInputText('');
    setSubtaskInputDueDate(null);
  };

  const handleRemoveSubtask = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      subtasks: prev.subtasks.filter((st) => st.id !== id),
    }));
  };

  const handleToggleSubtask = (id: string) => {
    const target = formData.subtasks.find((st) => st.id === id);
    if (target) {
      if (!target.isCompleted) {
        playCheckSound();
      } else {
        playUncheckSound();
      }
    }
    setFormData((prev) => ({
      ...prev,
      subtasks: prev.subtasks.map((st) =>
        st.id === id ? { ...st, isCompleted: !st.isCompleted } : st
      ),
    }));
  };

  const handleUpdateSubtaskTitle = (id: string, newTitle: string) => {
    setFormData((prev) => ({
      ...prev,
      subtasks: prev.subtasks.map((st) => (st.id === id ? { ...st, title: newTitle } : st)),
    }));
  };

  const handleUpdateSubtaskDueDate = (id: string, newDueDate: string | null) => {
    setFormData((prev) => ({
      ...prev,
      subtasks: prev.subtasks.map((st) => (st.id === id ? { ...st, dueDate: newDueDate } : st)),
    }));
  };

  const handleMoveSubtaskUp = (index: number) => {
    if (index <= 0) return;
    setFormData((prev) => {
      const updated = [...prev.subtasks];
      const temp = updated[index];
      updated[index] = updated[index - 1];
      updated[index - 1] = temp;
      return { ...prev, subtasks: updated };
    });
  };

  const handleMoveSubtaskDown = (index: number) => {
    if (index >= formData.subtasks.length - 1) return;
    setFormData((prev) => {
      const updated = [...prev.subtasks];
      const temp = updated[index];
      updated[index] = updated[index + 1];
      updated[index + 1] = temp;
      return { ...prev, subtasks: updated };
    });
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setError(pick('Add a task title.', 'กรุณาใส่ชื่องาน'));
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const selectedCategory = findCategoryByTaskValue(categories, formData.category);
      const linkChip = formData.linkUrl.trim()
        ? {
            url: formData.linkUrl.trim(),
            label: formData.linkLabel.trim() || undefined,
            icon: formData.linkIcon || 'link',
          }
        : undefined;

      await onSubmit({
        title: formData.title,
        description: formData.description,
        category: selectedCategory?.id || formData.category || getDefaultCategoryValue(categories),
        dueDate: formData.dueDate ? parseToDate(formData.dueDate) : null,
        setId: formData.setId || activePresetId || undefined,
        subtasks: formData.subtasks || [],
        linkChip,
      });
    } catch (err) {
      setError(
        isEdit
          ? pick('Could not save task changes. Please try again.', 'บันทึกการแก้ไขไม่สำเร็จ ลองใหม่อีกครั้ง')
          : pick(
              'Could not create the task. Check your connection and try again.',
              'สร้างงานไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่'
            )
      );
      console.error(isEdit ? 'Error updating task:' : 'Error creating task:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      data-task-form-modal="true"
      className={`${backdropClass} fixed inset-0 bg-gradient-to-b from-slate-950/45 via-purple-950/30 to-slate-950/45 backdrop-blur-sm flex items-center justify-center z-[9999] p-2.5 sm:p-4 overflow-hidden`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? t.tasks.editTask : pick('Add New Task', 'เพิ่มงานใหม่')}
        className={`${panelClass} w-full max-w-lg max-h-[92dvh] sm:max-h-[86dvh] flex flex-col bg-[#f1e9fa] border border-purple-300/80 rounded-3xl shadow-[0_24px_60px_rgba(59,7,100,0.34)] overflow-hidden`}
      >
        <form onSubmit={handleFormSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* Unified Modal Hero Header */}
          <div className="modal-hero-header bg-gradient-to-br from-[#3b0764] via-[#581c87] to-[#701a75] text-white px-4 py-3.5 sm:px-5 sm:py-4 shrink-0 relative overflow-hidden">
            <div className="absolute -right-10 -bottom-10 w-36 h-36 bg-pink-500/20 rounded-full blur-2xl pointer-events-none" />
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shrink-0">
                  {isEdit ? (
                    <Settings2 className="text-amber-300" size={18} />
                  ) : (
                    <Plus className="text-amber-300" size={19} />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-xl font-black text-white leading-tight truncate">
                    {isEdit ? t.tasks.editTask : pick('Add New Task', 'เพิ่มงานใหม่')}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-purple-200/85 truncate">
                    {isEdit
                      ? pick('Update details, deadline, or subtasks', 'ปรับรายละเอียด เดดไลน์ หรือรายการงานย่อย')
                      : pick('Set deadline, category, and checklist', 'ระบุชื่องาน เดดไลน์ หมวดหมู่ และงานย่อย')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/20 text-purple-100 hover:text-white transition flex items-center justify-center border border-white/15 shrink-0 disabled:opacity-50"
                aria-label={t.common.close}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Scrollable Form Body */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-5 space-y-3.5">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs sm:text-sm font-semibold">
                {error}
              </div>
            )}

            {/* Primary Details Card: Title -> Category / Period / Due Date (+ Quick Dates) -> Description */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-3.5">
              {/* Task Title */}
              <div>
                <label
                  htmlFor={`${idPrefix}title`}
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  {pick('Task Title *', 'ชื่องาน *')}
                </label>
                <input
                  id={`${idPrefix}title`}
                  type="text"
                  value={formData.title}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, title: e.target.value }));
                    if (error) setError(null);
                  }}
                  placeholder={pick('Enter task title', 'ระบุชื่องาน...')}
                  className="w-full h-10 sm:h-11 rounded-xl border border-purple-200/90 bg-slate-50/70 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                  disabled={isSubmitting}
                  autoFocus={!isEdit}
                />
              </div>

              {/* Category, Period & Due Date Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {/* Category with Color Indicator */}
                <div>
                  <label
                    htmlFor={`${idPrefix}category`}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0 border border-black/10"
                      style={{ backgroundColor: selectedCategoryObj?.color || '#C4B5FD' }}
                    />
                    <span className="truncate">{pick('Category', 'หมวดหมู่')}</span>
                  </label>
                  <select
                    id={`${idPrefix}category`}
                    value={formData.category}
                    onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full h-10 rounded-xl border border-purple-200/90 bg-slate-50/70 px-2.5 text-xs sm:text-sm text-slate-900 transition focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                    disabled={isSubmitting}
                  >
                    {isEditCategoryMissing && (
                      <option value={formData.category}>{formData.category}</option>
                    )}
                    {categories.length === 0 ? (
                      <option value={DEFAULT_TASK_CATEGORY_NAME}>{DEFAULT_TASK_CATEGORY_NAME}</option>
                    ) : (
                      categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {/* Task Preset (Period) */}
                <div>
                  <label
                    htmlFor={`${idPrefix}task-preset`}
                    className="block text-xs font-bold text-slate-700 mb-1 truncate"
                  >
                    {t.tasks.period}
                  </label>
                  <select
                    id={`${idPrefix}task-preset`}
                    value={formData.setId}
                    onChange={(e) => setFormData((prev) => ({ ...prev, setId: e.target.value }))}
                    className="w-full h-10 rounded-xl border border-purple-200/90 bg-slate-50/70 px-2.5 text-xs sm:text-sm text-slate-900 transition focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                    disabled={isSubmitting}
                  >
                    {presets.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Due Date */}
                <div className="col-span-2 sm:col-span-1">
                  <label
                    htmlFor={`${idPrefix}dueDate`}
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    {pick('Due Date', 'วันครบกำหนด')}
                  </label>
                  <input
                    id={`${idPrefix}dueDate`}
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData((prev) => ({ ...prev, dueDate: e.target.value }))}
                    className="w-full h-10 rounded-xl border border-purple-200/90 bg-slate-50/70 px-2.5 text-xs sm:text-sm text-slate-900 transition focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              {/* Quick Date Shortcuts */}
              <div className="flex items-center flex-wrap gap-1.5 -mt-1">
                <span className="text-[10.5px] font-bold text-slate-400 mr-0.5">
                  {pick('Quick date:', 'เลือกไว:')}
                </span>
                {[
                  { label: pick('Today', 'วันนี้'), value: todayStr },
                  { label: pick('Tomorrow', 'พรุ่งนี้'), value: tomorrowStr },
                  { label: pick('+7 days', '+7 วัน'), value: nextWeekStr },
                ].map((opt) => {
                  const isActive = formData.dueDate === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      data-sound="switch"
                      disabled={isSubmitting}
                      onClick={() => setFormData((prev) => ({ ...prev, dueDate: opt.value }))}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition-colors ${
                        isActive
                          ? 'bg-purple-600 text-white border-transparent shadow-2xs'
                          : 'bg-purple-50/70 text-purple-700 border-purple-200/80 hover:bg-purple-100/80'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                {formData.dueDate && (
                  <button
                    type="button"
                    data-sound="switch"
                    disabled={isSubmitting}
                    onClick={() => setFormData((prev) => ({ ...prev, dueDate: '' }))}
                    className="px-2 py-0.5 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    {t.common.clear}
                  </button>
                )}
              </div>

              {/* Description Textarea */}
              <div>
                <label
                  htmlFor={`${idPrefix}description`}
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  {pick('Notes', 'รายละเอียดเพิ่มเติม')}{' '}
                  <span className="font-normal text-slate-400">({t.common.optional})</span>
                </label>
                <textarea
                  id={`${idPrefix}description`}
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder={pick(
                    'Add details or notes...',
                    'บันทึกรายละเอียดเพิ่มเติม...'
                  )}
                  rows={2}
                  className="w-full rounded-xl border border-purple-200/90 bg-slate-50/70 px-3.5 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 transition resize-none focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                  disabled={isSubmitting}
                />
              </div>
            </div>

            {/* Subtasks Checklist Card */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <ListChecks className="w-4 h-4 text-purple-600" />
                  <span>{pick('Subtasks (Checklist)', 'งานย่อย (Checklist)')}</span>
                </label>
                {formData.subtasks.length > 0 && (
                  <span className="text-[11px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200/80 tabular-nums">
                    {formData.subtasks.filter((s) => s.isCompleted).length}/{formData.subtasks.length}{' '}
                    {t.tasks.done}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <input
                  type="text"
                  value={subtaskInputText}
                  onChange={(e) => setSubtaskInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubtask();
                    }
                  }}
                  placeholder={pick(
                    'Type subtask and press Enter...',
                    'พิมพ์ชื่องานย่อยแล้วกด Enter...'
                  )}
                  className="flex-1 min-w-0 h-9 rounded-xl border border-purple-200/90 bg-slate-50/70 px-3 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                  disabled={isSubmitting}
                />
                <SubtaskDateControl
                  variant="input"
                  dueDate={subtaskInputDueDate}
                  onChange={setSubtaskInputDueDate}
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  onClick={handleAddSubtask}
                  disabled={isSubmitting || !subtaskInputText.trim()}
                  className="h-9 px-3 text-xs font-bold text-white bg-gradient-to-r from-purple-600 to-pink-500 hover:brightness-105 disabled:opacity-45 rounded-xl transition inline-flex items-center gap-1 shadow-2xs shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.common.add}</span>
                </button>
              </div>

              {formData.subtasks.length > 0 && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                  {formData.subtasks.map((st, index) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50/80 border border-purple-100 hover:border-purple-200 transition group"
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={st.isCompleted}
                          onClick={() => handleToggleSubtask(st.id)}
                          className={`h-4 w-4 rounded border transition flex items-center justify-center shrink-0 ${
                            st.isCompleted
                              ? 'bg-gradient-to-br from-pink-400 to-purple-500 border-transparent text-white'
                              : 'bg-white border-purple-300 text-transparent hover:border-purple-400'
                          }`}
                        >
                          <svg
                            className="w-3 h-3"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={3}
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                        </button>
                        <input
                          type="text"
                          value={st.title}
                          onChange={(e) => handleUpdateSubtaskTitle(st.id, e.target.value)}
                          className={`flex-1 min-w-0 bg-transparent text-xs sm:text-sm focus:outline-none focus:bg-white focus:ring-1 focus:ring-purple-400 rounded px-1.5 py-0.5 transition ${
                            st.isCompleted
                              ? 'line-through text-slate-400'
                              : 'text-slate-800 font-medium'
                          }`}
                          placeholder={pick('Subtask title...', 'ชื่องานย่อย...')}
                        />
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <SubtaskDateControl
                          variant="modal"
                          dueDate={st.dueDate}
                          isCompleted={st.isCompleted}
                          onChange={(newDate) => handleUpdateSubtaskDueDate(st.id, newDate)}
                          disabled={isSubmitting}
                        />
                        <div className="flex items-center gap-0.5 opacity-75 group-hover:opacity-100 transition">
                          <button
                            type="button"
                            onClick={() => handleMoveSubtaskUp(index)}
                            disabled={index === 0}
                            className="p-1 rounded text-slate-400 hover:text-purple-700 hover:bg-purple-100/70 disabled:opacity-25 disabled:hover:bg-transparent transition"
                            title="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSubtaskDown(index)}
                            disabled={index === formData.subtasks.length - 1}
                            className="p-1 rounded text-slate-400 hover:text-purple-700 hover:bg-purple-100/70 disabled:opacity-25 disabled:hover:bg-transparent transition"
                            title="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSubtask(st.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition ml-0.5"
                            title="Remove subtask"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Collapsible Link Smart Chip Card */}
            <div className="rounded-2xl bg-white border border-purple-200/80 shadow-xs overflow-hidden">
              <button
                type="button"
                data-sound="switch"
                onClick={() => setIsLinkExpanded((prev) => !prev)}
                className="w-full px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-purple-50/40 transition-colors"
              >
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5 min-w-0">
                  <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
                  <span className="truncate">
                    {pick('Link Smart Chip', 'แนบลิงก์ Smart Chip')}
                  </span>
                  <span className="font-normal text-slate-400 shrink-0">({t.common.optional})</span>
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {formData.linkUrl.trim() && !isLinkExpanded && (
                    <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-bold max-w-[120px] truncate">
                      {formData.linkLabel || pick('Attached', 'แนบแล้ว')}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      isLinkExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              <SmoothCollapse isOpen={isLinkExpanded}>
                <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-1 border-t border-purple-100/80 space-y-3">
                  <div className="flex items-center gap-2 pt-2">
                    <input
                      type="url"
                      value={formData.linkUrl}
                      onChange={(e) => handleLinkUrlChange(e.target.value)}
                      placeholder={pick(
                        'Paste URL (GitHub, Google Drive, Docs...)',
                        'วางลิงก์ URL (เช่น GitHub, Google Drive, Docs...)'
                      )}
                      className="flex-1 min-w-0 h-9 rounded-xl border border-purple-200/90 bg-slate-50/70 px-3 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                      disabled={isSubmitting}
                    />
                    {formData.linkUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            linkUrl: '',
                            linkLabel: '',
                            linkIcon: 'link',
                          }))
                        }
                        className="text-xs font-bold text-rose-600 hover:underline shrink-0"
                      >
                        {t.common.clear}
                      </button>
                    )}
                  </div>

                  <SmoothCollapse isOpen={formData.linkUrl.trim() !== ''}>
                    <div className="space-y-2.5 pt-2 border-t border-purple-100/70">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                          {pick('Display Text (Label)', 'ข้อความที่แสดง')}
                        </label>
                        <input
                          type="text"
                          value={formData.linkLabel}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, linkLabel: e.target.value }))
                          }
                          placeholder={pick(
                            'Display text (e.g. GitHub Repo)',
                            'ชื่อเรียกสั้น ๆ ของลิงก์ (เช่น สไลด์นำเสนอ)'
                          )}
                          className="w-full h-9 rounded-xl border border-purple-200/90 bg-slate-50/70 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-purple-500 focus:outline-none"
                          disabled={isSubmitting}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                          {pick('Chip Icon', 'ไอคอน')}
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {CHIP_ICON_OPTIONS.map((opt) => {
                            const IconComp = opt.icon;
                            const isSelected = (formData.linkIcon || 'link') === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                data-sound="switch"
                                onClick={() =>
                                  setFormData((prev) => ({ ...prev, linkIcon: opt.id }))
                                }
                                className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-xl text-xs transition-colors ${
                                  isSelected
                                    ? 'bg-purple-600 text-white shadow-xs font-bold'
                                    : 'bg-slate-50/80 text-slate-700 hover:bg-purple-50 border border-purple-200/80 font-medium'
                                }`}
                              >
                                <IconComp className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate text-center">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-1 flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-500">
                          {t.common.preview}:
                        </span>
                        <TaskSmartChip
                          chip={{
                            url: formData.linkUrl,
                            label: formData.linkLabel,
                            icon: formData.linkIcon,
                          }}
                        />
                      </div>
                    </div>
                  </SmoothCollapse>
                </div>
              </SmoothCollapse>
            </div>
          </div>

          {/* Compact Side-by-Side Footer (saves mobile screen space) */}
          <div className="grid grid-cols-2 gap-2.5 px-4 py-3 sm:px-5 sm:py-3.5 bg-white border-t border-purple-100 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-10 sm:h-11 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 disabled:opacity-50 text-xs sm:text-sm font-bold px-4 rounded-xl transition-colors"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 sm:h-11 bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 hover:brightness-105 disabled:opacity-50 text-white text-xs sm:text-sm font-bold px-4 rounded-xl transition shadow-md shadow-purple-500/25"
            >
              {isSubmitting
                ? isEdit
                  ? t.common.saving
                  : t.common.adding
                : isEdit
                ? t.common.saveChanges
                : t.tasks.addTask}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
