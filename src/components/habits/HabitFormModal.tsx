import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Flame,
  Layers,
  Library,
  Palette,
  Pencil,
  Pipette,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import {
  DailyHabit,
  HabitSet,
  RoutineHabitConfig,
  TaskLinkChip,
  TimeSlot,
  getHabitSetIds,
} from '@/types';
import { ALL_WEEKDAYS } from '@/constants/defaults';
import { PASTEL_HABIT_COLORS } from '@/constants/colors';
import { getHabitColorHex } from '@/utils/colorUtils';
import { getHabitConfigForRoutine, sanitizeRoutineConfig } from '@/utils/habitSchedule';
import { calculateStreak } from '@/utils/habitStats';
import { TimePickerInput } from '@/components/ui/TimePickerInput';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { CHIP_ICON_OPTIONS, TaskSmartChip, autoDetectLinkChip } from '@/components/tasks/TaskSmartChip';
import { useLanguage } from '@/context/LanguageContext';
import { useModalTransition } from '@/hooks/useModalTransition';
import { WEEKDAY_FULL_BY_LANG, WEEKDAY_SHORT_BY_LANG, formatScheduledDaysLocalized } from '@/i18n';

export interface HabitFormSubmitData {
  title: string;
  scheduledDays: number[];
  startTime: string;
  endTime: string;
  customSchedule?: Record<number, TimeSlot[]> | null;
  color: string;
  setIds: string[];
  targetValue?: number;
  targetUnit?: string;
  linkChip?: TaskLinkChip;
}

export interface AddExistingHabitSelection {
  habit: DailyHabit;
  config: RoutineHabitConfig;
}

interface HabitFormModalProps {
  isOpen: boolean;
  mode: 'add' | 'edit';
  initialAddTab?: 'new' | 'existing';
  initialHabit?: DailyHabit | null;
  allHabits: DailyHabit[];
  sortedHabitSets: HabitSet[];
  activeSetId: string;
  onClose: () => void;
  onSubmit: (data: HabitFormSubmitData) => Promise<void>;
  onAddExisting?: (selections: AddExistingHabitSelection[]) => Promise<void>;
}

const ORDERED_DAYS_MON_FIRST = [1, 2, 3, 4, 5, 6, 0] as const;

const getSwatchIconColor = (hex: string): string => {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0f172a' : '#ffffff';
};

export const HabitFormModal: React.FC<HabitFormModalProps> = ({
  isOpen,
  mode,
  initialAddTab = 'new',
  initialHabit,
  allHabits,
  sortedHabitSets,
  activeSetId,
  onClose,
  onSubmit,
  onAddExisting,
}) => {
  const { lang, t, pick } = useLanguage();
  const weekdayShort = WEEKDAY_SHORT_BY_LANG[lang];
  const weekdayFull = WEEKDAY_FULL_BY_LANG[lang];
  const [addTab, setAddTab] = useState<'new' | 'existing'>('new');
  const [librarySearch, setLibrarySearch] = useState('');
  const [selectedExistingIds, setSelectedExistingIds] = useState<string[]>([]);
  const [customizeExisting, setCustomizeExisting] = useState(false);

  const [title, setTitle] = useState('');
  const [scheduledDays, setScheduledDays] = useState<number[]>([...ALL_WEEKDAYS]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [isAdvancedSchedule, setIsAdvancedSchedule] = useState(false);
  const [customSchedule, setCustomSchedule] = useState<Record<number, TimeSlot[]>>({});
  const [habitColor, setHabitColor] = useState<string>(PASTEL_HABIT_COLORS[0]);
  const [habitSetIds, setHabitSetIds] = useState<string[]>([]);
  const [routineSearchQuery, setRoutineSearchQuery] = useState('');
  const [targetValue, setTargetValue] = useState<number | undefined>(undefined);
  const [targetUnit, setTargetUnit] = useState<string | undefined>(undefined);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [linkIcon, setLinkIcon] = useState('link');
  const [isGoalExpanded, setIsGoalExpanded] = useState(false);
  const [isLinkExpanded, setIsLinkExpanded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeSet = useMemo(
    () => sortedHabitSets.find((s) => s.id === activeSetId),
    [sortedHabitSets, activeSetId]
  );

  const habitSetNameMap = useMemo(() => {
    const map = new Map<string, HabitSet>();
    sortedHabitSets.forEach((s) => map.set(s.id, s));
    return map;
  }, [sortedHabitSets]);

  // Existing habits not currently in the active routine
  const availableLibraryHabits = useMemo(() => {
    if (mode !== 'add' || !activeSetId) return [];
    const defaultSetId = sortedHabitSets[0]?.id;
    return allHabits
      .filter((h) => {
        const ids = getHabitSetIds(h);
        if (ids.length > 0) return !ids.includes(activeSetId);
        return activeSetId !== defaultSetId;
      })
      .sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' })
      );
  }, [mode, allHabits, activeSetId, sortedHabitSets]);

  const filteredLibraryHabits = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    if (!q) return availableLibraryHabits;
    return availableLibraryHabits.filter((h) => h.title.toLowerCase().includes(q));
  }, [availableLibraryHabits, librarySearch]);

  const singleSelectedLibraryHabit = useMemo(() => {
    if (selectedExistingIds.length !== 1) return null;
    return availableLibraryHabits.find((h) => h.id === selectedExistingIds[0]) || null;
  }, [selectedExistingIds, availableLibraryHabits]);

  useEffect(() => {
    if (!isOpen) return;

    setError(null);
    setRoutineSearchQuery('');
    setLibrarySearch('');
    setSelectedExistingIds([]);
    setCustomizeExisting(false);
    setAddTab(mode === 'add' ? initialAddTab : 'new');
    setIsSubmitting(false);

    if (mode === 'edit' && initialHabit) {
      const effectiveCfg = getHabitConfigForRoutine(initialHabit, activeSetId);
      const existingUrl = initialHabit.linkChip?.url || '';
      setTitle(initialHabit.title);
      setScheduledDays(effectiveCfg.scheduledDays || [...ALL_WEEKDAYS]);
      setStartTime(effectiveCfg.startTime || '09:00');
      setEndTime(effectiveCfg.endTime || '10:00');
      setHabitColor(getHabitColorHex(initialHabit, allHabits));
      const currentSetIds = getHabitSetIds(initialHabit);
      setHabitSetIds(currentSetIds.length > 0 ? currentSetIds : activeSetId ? [activeSetId] : []);
      setTargetValue(effectiveCfg.targetValue);
      setTargetUnit(effectiveCfg.targetUnit);
      setLinkUrl(existingUrl);
      setLinkLabel(initialHabit.linkChip?.label || '');
      setLinkIcon(initialHabit.linkChip?.icon || 'link');
      setIsGoalExpanded(Boolean(effectiveCfg.targetValue && effectiveCfg.targetValue > 0));
      setIsLinkExpanded(Boolean(existingUrl));

      const hasCustom =
        effectiveCfg.customSchedule && Object.keys(effectiveCfg.customSchedule).length > 0;
      setIsAdvancedSchedule(Boolean(hasCustom));
      setCustomSchedule(
        effectiveCfg.customSchedule ? JSON.parse(JSON.stringify(effectiveCfg.customSchedule)) : {}
      );
    } else {
      setTitle('');
      setScheduledDays([...ALL_WEEKDAYS]);
      setStartTime('09:00');
      setEndTime('10:00');
      setIsAdvancedSchedule(false);
      setCustomSchedule({});
      setHabitColor(PASTEL_HABIT_COLORS[0]);
      setHabitSetIds(activeSetId ? [activeSetId] : []);
      setTargetValue(undefined);
      setTargetUnit(undefined);
      setLinkUrl('');
      setLinkLabel('');
      setLinkIcon('link');
      setIsGoalExpanded(false);
      setIsLinkExpanded(false);
    }
  }, [isOpen, mode, initialAddTab, initialHabit, allHabits, activeSetId]);

  // Seed schedule/target inputs when user selects a single existing habit to customize
  useEffect(() => {
    if (!singleSelectedLibraryHabit) {
      setCustomizeExisting(false);
      return;
    }
    const firstRoutineId = getHabitSetIds(singleSelectedLibraryHabit)[0];
    const baseCfg = getHabitConfigForRoutine(singleSelectedLibraryHabit, firstRoutineId);
    setScheduledDays(baseCfg.scheduledDays || [...ALL_WEEKDAYS]);
    setStartTime(baseCfg.startTime || '09:00');
    setEndTime(baseCfg.endTime || '10:00');
    setTargetValue(baseCfg.targetValue);
    setTargetUnit(baseCfg.targetUnit);
    setIsAdvancedSchedule(false);
    setCustomSchedule({});
  }, [singleSelectedLibraryHabit]);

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
  const showLibraryToggle = !isEdit && Boolean(onAddExisting) && availableLibraryHabits.length > 0;
  const isLibraryTab = showLibraryToggle && addTab === 'existing';
  const isSharedAcrossRoutines =
    isEdit && Boolean(initialHabit && getHabitSetIds(initialHabit).length > 1);
  const isCustomHabitColor = !PASTEL_HABIT_COLORS.some(
    (c) => c.toUpperCase() === habitColor.toUpperCase()
  );

  const toggleExistingSelection = (habitId: string) => {
    setError(null);
    setSelectedExistingIds((prev) =>
      prev.includes(habitId) ? prev.filter((id) => id !== habitId) : [...prev, habitId]
    );
  };

  const handleAddExistingSubmit = async () => {
    if (!onAddExisting || selectedExistingIds.length === 0) {
      setError(pick('Please select at least one habit to add.', 'กรุณาเลือกอย่างน้อย 1 กิจวัตร'));
      return;
    }

    if (singleSelectedLibraryHabit && customizeExisting && endTime <= startTime) {
      setError(pick('End time must be after start time', 'เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่มต้น'));
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const selections: AddExistingHabitSelection[] = selectedExistingIds
        .map((id) => availableLibraryHabits.find((h) => h.id === id))
        .filter((h): h is DailyHabit => Boolean(h))
        .map((habit) => {
          if (
            singleSelectedLibraryHabit &&
            habit.id === singleSelectedLibraryHabit.id &&
            customizeExisting
          ) {
            return {
              habit,
              config: sanitizeRoutineConfig({
                scheduledDays,
                startTime,
                endTime,
                targetValue: targetValue && targetValue > 0 ? targetValue : undefined,
                targetUnit: targetUnit?.trim() || undefined,
              }),
            };
          }
          const firstRoutineId = getHabitSetIds(habit)[0];
          return {
            habit,
            config: getHabitConfigForRoutine(habit, firstRoutineId),
          };
        });

      await onAddExisting(selections);
    } catch (err) {
      setError(
        pick('Failed to add existing habit(s). Please try again.', 'เพิ่มกิจวัตรไม่สำเร็จ กรุณาลองใหม่')
      );
      console.error('Error adding existing habit(s):', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLinkUrlChange = (newUrl: string) => {
    const auto = autoDetectLinkChip(newUrl);
    const shouldAutoIcon = !linkIcon || linkIcon === 'link' || !linkUrl;
    const shouldAutoLabel = !linkLabel;
    setLinkUrl(newUrl);
    if (shouldAutoIcon) setLinkIcon(auto.icon);
    if (shouldAutoLabel) setLinkLabel(auto.suggestedLabel);
  };

  const addSlot = (dayIndex: number) => {
    const existing =
      customSchedule[dayIndex] && customSchedule[dayIndex].length > 0
        ? customSchedule[dayIndex]
        : [{ startTime, endTime }];
    const lastSlot = existing[existing.length - 1];
    const nextStart = lastSlot ? lastSlot.endTime : startTime;
    let nextEnd = '21:00';
    if (nextStart >= nextEnd) {
      const [h, m] = nextStart.split(':').map(Number);
      const endH = Math.min(23, (h + 1) % 24);
      nextEnd = `${String(endH).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }

    setCustomSchedule((prev) => ({
      ...prev,
      [dayIndex]: [...existing, { startTime: nextStart, endTime: nextEnd }],
    }));
  };

  const updateSlot = (
    dayIndex: number,
    slotIndex: number,
    field: 'startTime' | 'endTime',
    value: string
  ) => {
    setCustomSchedule((prev) => {
      const currentSlots =
        prev[dayIndex] && prev[dayIndex].length > 0 ? prev[dayIndex] : [{ startTime, endTime }];
      const daySlots = [...currentSlots];
      if (slotIndex >= 0 && slotIndex < daySlots.length) {
        daySlots[slotIndex] = { ...daySlots[slotIndex], [field]: value };
      }
      return { ...prev, [dayIndex]: daySlots };
    });
  };

  const removeSlot = (dayIndex: number, slotIndex: number) => {
    setCustomSchedule((prev) => {
      const currentSlots =
        prev[dayIndex] && prev[dayIndex].length > 0 ? prev[dayIndex] : [{ startTime, endTime }];
      return { ...prev, [dayIndex]: currentSlots.filter((_, idx) => idx !== slotIndex) };
    });
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      setError(pick('Habit name is required', 'กรุณาใส่ชื่อกิจวัตร'));
      return;
    }

    if (!isAdvancedSchedule && endTime <= startTime) {
      setError(pick('End time must be after start time', 'เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่มต้น'));
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const targetSetIds = habitSetIds.length > 0 ? habitSetIds : activeSetId ? [activeSetId] : [];
      let scheduleToSave: Record<number, TimeSlot[]> | null = null;

      if (isAdvancedSchedule) {
        const finalSchedule: Record<number, TimeSlot[]> = {};
        for (const dayId of scheduledDays) {
          finalSchedule[dayId] =
            customSchedule[dayId] && customSchedule[dayId].length > 0
              ? customSchedule[dayId]
              : [{ startTime, endTime }];
        }
        if (Object.keys(finalSchedule).length > 0) {
          scheduleToSave = finalSchedule;
        }
      }

      const linkChip = linkUrl.trim()
        ? {
            url: linkUrl.trim(),
            label: linkLabel.trim() || undefined,
            icon: linkIcon || 'link',
          }
        : undefined;

      await onSubmit({
        title: title.trim(),
        scheduledDays,
        startTime,
        endTime,
        customSchedule: scheduleToSave,
        color: habitColor,
        setIds: targetSetIds,
        targetValue: targetValue && targetValue > 0 ? targetValue : undefined,
        targetUnit: targetUnit?.trim() || undefined,
        linkChip,
      });
    } catch (err) {
      setError(
        isEdit
          ? pick('Failed to save habit. Please try again.', 'บันทึกกิจวัตรไม่สำเร็จ ลองใหม่อีกครั้ง')
          : pick('Failed to add habit. Please try again.', 'สร้างกิจวัตรไม่สำเร็จ ลองใหม่อีกครั้ง')
      );
      console.error(isEdit ? 'Error saving habit:' : 'Error adding habit:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      className={`${backdropClass} fixed inset-0 bg-gradient-to-b from-slate-950/45 via-purple-950/30 to-slate-950/45 backdrop-blur-sm flex items-center justify-center ${
        isEdit ? 'z-[10000]' : 'z-[9999]'
      } p-2.5 sm:p-4 overflow-hidden`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? pick('Edit Habit', 'แก้ไขกิจวัตร') : t.habits.addHabit}
        className={`${panelClass} w-full max-w-lg max-h-[92dvh] sm:max-h-[86dvh] flex flex-col bg-[#f1e9fa] border border-purple-300/80 rounded-3xl shadow-[0_24px_60px_rgba(59,7,100,0.34)] overflow-hidden`}
      >
        <form onSubmit={handleFormSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* Unified Modal Hero Header + Integrated Create/Library Toggle */}
          <div className="modal-hero-header bg-gradient-to-br from-[#3b0764] via-[#581c87] to-[#701a75] text-white px-4 py-3.5 sm:px-5 sm:py-4 shrink-0 relative overflow-hidden">
            <div className="absolute -right-10 -bottom-10 w-36 h-36 bg-pink-500/20 rounded-full blur-2xl pointer-events-none" />
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shrink-0">
                  {isEdit ? (
                    <Pencil className="text-amber-300" size={17} />
                  ) : (
                    <Flame className="text-amber-300" size={18} />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-xl font-black text-white leading-tight truncate">
                    {isEdit ? pick('Edit Habit', 'แก้ไขกิจวัตร') : t.habits.addHabit}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-purple-200/85 truncate">
                    {isEdit
                      ? pick('Customize schedule, color, and goals', 'ปรับวันเวลา สี Routine และเป้าหมาย')
                      : pick('Build a routine or reuse from library', 'สร้างกิจวัตรใหม่หรือดึงจากคลังเดิม')}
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

            {showLibraryToggle && (
              <div className="relative z-10 mt-3 grid grid-cols-2 gap-1 p-1 rounded-2xl bg-black/25 border border-white/15">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                  style={{
                    width: 'calc((100% - 12px) / 2)',
                    transform: `translate3d(calc(${addTab === 'existing' ? 1 : 0} * (100% + 4px)), 0, 0)`,
                  }}
                />
                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => {
                    setAddTab('new');
                    setError(null);
                  }}
                  className={`relative z-10 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-colors ${
                    addTab === 'new'
                      ? 'text-white'
                      : 'text-purple-200 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.habits.createNew}</span>
                </button>
                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => {
                    setAddTab('existing');
                    setError(null);
                  }}
                  className={`relative z-10 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-colors ${
                    addTab === 'existing'
                      ? 'text-white'
                      : 'text-purple-200 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Library className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.habits.fromLibrary}</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-black/20 text-white text-[10px] font-extrabold tabular-nums">
                    {availableLibraryHabits.length}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Scrollable Form Body */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-3.5 sm:p-5 space-y-3.5">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs sm:text-sm font-semibold">
                {error}
              </div>
            )}

            {isLibraryTab ? (
              <div className="space-y-3">
                <div className="rounded-2xl bg-white border border-purple-200/80 px-3.5 py-2.5 shadow-2xs">
                  <p className="text-xs font-bold text-slate-900">
                    {pick('Reuse habits in ', 'ดึงกิจวัตรมาใช้ใน ')}
                    <span className="text-purple-700">
                      {activeSet?.name || pick('this routine', 'Routine นี้')}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {pick(
                      'Keeps your streak & heatmap continuous with its own independent schedule.',
                      'Streak และ Heatmap ต่อเนื่องตลอดชีพ พร้อมตั้งเวลาแยกเฉพาะ Routine นี้ได้'
                    )}
                  </p>
                </div>

                {availableLibraryHabits.length > 5 && (
                  <div className="relative">
                    <Search className="w-4 h-4 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={librarySearch}
                      onChange={(e) => setLibrarySearch(e.target.value)}
                      placeholder={pick('Search existing habits...', 'ค้นหากิจวัตรที่มีอยู่...')}
                      className="w-full h-10 pl-9 pr-8 rounded-xl bg-white border border-purple-200/90 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-400/25 focus:outline-none"
                    />
                    {librarySearch && (
                      <button
                        type="button"
                        onClick={() => setLibrarySearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label="Clear search"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}

                {filteredLibraryHabits.length === 0 ? (
                  <div className="py-8 rounded-2xl bg-white border border-purple-200/80 text-center text-xs font-semibold text-slate-500">
                    {t.common.noMatches}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredLibraryHabits.map((h) => {
                      const isSelected = selectedExistingIds.includes(h.id);
                      const colorHex = getHabitColorHex(h, allHabits);
                      const originSetIds = getHabitSetIds(h);
                      const firstOriginId = originSetIds[0];
                      const previewCfg = getHabitConfigForRoutine(h, firstOriginId);
                      const originNames = originSetIds
                        .map((id) => habitSetNameMap.get(id)?.name)
                        .filter((n): n is string => Boolean(n));
                      const streak = calculateStreak(
                        h.completedDates || [],
                        previewCfg.scheduledDays,
                        previewCfg.targetValue,
                        h.dailyProgress,
                        h.notScheduledDates,
                        h.dailyTargets
                      );

                      return (
                        <button
                          key={h.id}
                          type="button"
                          data-sound="switch"
                          onClick={() => toggleExistingSelection(h.id)}
                          className={`w-full text-left rounded-2xl border p-3 transition-colors flex items-center gap-3 ${
                            isSelected
                              ? 'bg-purple-50/90 border-purple-500 ring-2 ring-purple-500/20 shadow-xs'
                              : 'bg-white border-purple-200/75 hover:border-purple-300'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center shrink-0 transition ${
                              isSelected
                                ? 'bg-purple-600 border-purple-600 text-white'
                                : 'border-purple-200 bg-white'
                            }`}
                          >
                            {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>

                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: colorHex }}
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-sm font-bold text-slate-900 truncate">
                                {h.title}
                              </span>
                              {streak > 0 && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-orange-50 text-orange-600 text-[10px] font-extrabold shrink-0">
                                  <Flame className="w-2.5 h-2.5" />
                                  {streak}d
                                </span>
                              )}
                            </div>
                            <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 mt-0.5 text-[11px] text-slate-500 font-medium">
                              <span>
                                {previewCfg.startTime}–{previewCfg.endTime} ·{' '}
                                {formatScheduledDaysLocalized(previewCfg.scheduledDays, lang)}
                              </span>
                              {originNames.length > 0 && (
                                <span className="text-purple-600/85 truncate max-w-[160px]">
                                  • {originNames.slice(0, 2).join(', ')}
                                  {originNames.length > 2 ? ` +${originNames.length - 2}` : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Optional inline schedule override when exactly 1 habit is selected */}
                {singleSelectedLibraryHabit && (
                  <div className="pt-1 space-y-2.5">
                    <button
                      type="button"
                      data-sound="switch"
                      onClick={() => setCustomizeExisting((prev) => !prev)}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-colors ${
                        customizeExisting
                          ? 'bg-purple-600 text-white border-transparent shadow-xs'
                          : 'bg-white text-purple-700 border-purple-200/80 hover:border-purple-300'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {t.habits.customizeScheduleFor}{' '}
                          {activeSet?.name || pick('this routine', 'Routine นี้')}
                        </span>
                      </span>
                      <span className="text-[11px] opacity-90 shrink-0">
                        {customizeExisting ? t.habits.hide : t.common.optional}
                      </span>
                    </button>

                    <SmoothCollapse isOpen={customizeExisting}>
                      <div className="space-y-3 p-3.5 rounded-2xl bg-white border border-purple-200/80">
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-bold text-slate-700">
                              {pick('Days', 'วันที่ทำ')}
                            </span>
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                              <button
                                type="button"
                                onClick={() => setScheduledDays([...ALL_WEEKDAYS])}
                                className="text-purple-700 hover:underline"
                              >
                                {pick('All Days', 'ทุกวัน')}
                              </button>
                              <span className="text-purple-300">•</span>
                              <button
                                type="button"
                                onClick={() => setScheduledDays([1, 2, 3, 4, 5])}
                                className="text-purple-700 hover:underline"
                              >
                                {pick('Weekdays', 'จ.–ศ.')}
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-7 gap-1">
                            {weekdayShort.map((day, index) => (
                              <label key={index} className="cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={scheduledDays.includes(index)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setScheduledDays((prev) =>
                                        [...prev, index].sort((a, b) => a - b)
                                      );
                                    } else {
                                      setScheduledDays((prev) => prev.filter((d) => d !== index));
                                    }
                                  }}
                                  className="peer sr-only"
                                />
                                <span className="flex min-h-[32px] items-center justify-center rounded-xl border border-purple-200 bg-slate-50/70 text-[10px] sm:text-xs font-medium text-purple-900 peer-checked:border-transparent peer-checked:bg-gradient-to-r peer-checked:from-purple-600 peer-checked:to-pink-500 peer-checked:text-white peer-checked:font-bold">
                                  {day}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <TimePickerInput
                            value={startTime}
                            onChange={setStartTime}
                            label={pick('Start Time', 'เวลาเริ่ม')}
                            popoverPosition="top"
                            align="left"
                            required
                            disabled={isSubmitting}
                          />
                          <TimePickerInput
                            value={endTime}
                            onChange={setEndTime}
                            label={pick('End Time', 'เวลาจบ')}
                            popoverPosition="top"
                            align="right"
                            required
                            disabled={isSubmitting}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                              {pick('Target Value', 'จำนวนเป้าหมาย')}
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={targetValue ?? ''}
                              onChange={(e) =>
                                setTargetValue(
                                  e.target.value
                                    ? Math.max(1, parseInt(e.target.value, 10))
                                    : undefined
                                )
                              }
                              placeholder={pick('e.g. 5', 'เช่น 5')}
                              className="w-full h-9 rounded-xl border border-purple-200 bg-slate-50/70 px-3 text-xs text-slate-900 focus:bg-white focus:border-purple-500 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                              {pick('Unit', 'หน่วย')}
                            </label>
                            <input
                              type="text"
                              value={targetUnit ?? ''}
                              onChange={(e) => setTargetUnit(e.target.value)}
                              placeholder={pick('e.g. pages, mins', 'เช่น หน้า, นาที')}
                              className="w-full h-9 rounded-xl border border-purple-200 bg-slate-50/70 px-3 text-xs text-slate-900 focus:bg-white focus:border-purple-500 focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    </SmoothCollapse>
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* 1. Primary Card: Name -> Schedule Days -> Time & Slots */}
                <div className="p-3.5 sm:p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-4">
                  {/* Habit Title */}
                  <div>
                    <label
                      htmlFor="habit-form-title"
                      className="block text-xs font-bold text-slate-700 mb-1"
                    >
                      {pick('Habit Name *', 'ชื่อกิจวัตร *')}
                    </label>
                    <input
                      id="habit-form-title"
                      type="text"
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder={pick(
                        'e.g., Morning Exercise, Read 30 mins',
                        'เช่น ออกกำลังกาย, อ่านหนังสือ 30 นาที'
                      )}
                      className="w-full h-10 sm:h-11 rounded-xl border border-purple-200/90 bg-slate-50/70 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                      disabled={isSubmitting}
                      autoFocus={!isEdit}
                    />
                  </div>

                  {/* Per-routine scope notice when editing a shared habit */}
                  {isSharedAcrossRoutines && activeSet && (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-purple-50 border border-purple-200/80 text-purple-900">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: activeSet.color || '#A78BFA' }}
                      />
                      <p className="text-[11px] font-semibold truncate">
                        {pick('Schedule & goal apply to ', 'เวลาและเป้าหมายมีผลเฉพาะ ')}
                        <span className="font-extrabold text-purple-700">{activeSet.name}</span>
                        {pick(' only', ' เท่านั้น')}
                      </p>
                    </div>
                  )}

                  {/* Schedule Days */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-purple-600" />
                        <span>{pick('Schedule', 'วันที่ทำ')}</span>
                      </label>
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                        <button
                          type="button"
                          data-sound="switch"
                          onClick={() => setScheduledDays([...ALL_WEEKDAYS])}
                          className="text-purple-700 hover:underline transition"
                        >
                          {pick('All Days', 'ทุกวัน')}
                        </button>
                        <span className="text-purple-300">•</span>
                        <button
                          type="button"
                          data-sound="switch"
                          onClick={() => setScheduledDays([1, 2, 3, 4, 5])}
                          className="text-purple-700 hover:underline transition"
                        >
                          {pick('Weekdays', 'จ.–ศ.')}
                        </button>
                        <span className="text-purple-300">•</span>
                        <button
                          type="button"
                          data-sound="switch"
                          onClick={() => setScheduledDays([])}
                          className="text-slate-500 hover:text-rose-600 hover:underline transition"
                        >
                          {t.common.clear}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                      {weekdayShort.map((day, index) => (
                        <label key={index} className="cursor-pointer">
                          <input
                            type="checkbox"
                            checked={scheduledDays.includes(index)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setScheduledDays((prev) =>
                                  [...prev, index].sort((a, b) => a - b)
                                );
                              } else {
                                setScheduledDays((prev) => prev.filter((d) => d !== index));
                              }
                            }}
                            className="peer sr-only"
                          />
                          <span className="flex min-h-[34px] sm:min-h-[38px] items-center justify-center rounded-xl border border-purple-200/90 bg-slate-50/70 text-[10.5px] sm:text-xs font-medium text-purple-900 shadow-2xs transition-colors hover:bg-purple-50 hover:border-purple-300 peer-checked:border-transparent peer-checked:bg-gradient-to-r peer-checked:from-purple-600 peer-checked:to-pink-500 peer-checked:bg-purple-600 peer-checked:text-white peer-checked:font-bold peer-checked:shadow-sm">
                            {day}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Time & Slots */}
                  <div className="pt-3 border-t border-purple-100/80 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-purple-600" />
                        <span>{pick('Time & Slots', 'ช่วงเวลา')}</span>
                      </span>
                      <button
                        type="button"
                        data-sound="switch"
                        onClick={() => {
                          const next = !isAdvancedSchedule;
                          setIsAdvancedSchedule(next);
                          if (next && Object.keys(customSchedule).length === 0) {
                            const initSchedule: Record<number, TimeSlot[]> = {};
                            scheduledDays.forEach((dayId) => {
                              initSchedule[dayId] = [{ startTime, endTime }];
                            });
                            setCustomSchedule(initSchedule);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors border ${
                          isAdvancedSchedule
                            ? 'bg-purple-600 text-white border-transparent shadow-2xs'
                            : 'bg-purple-50/70 text-purple-700 border-purple-200/80 hover:bg-purple-100/70'
                        }`}
                      >
                        {isAdvancedSchedule
                          ? pick('✓ Per-Day Custom', '✓ แยกรายวัน')
                          : pick('+ Per-Day Custom', '+ ตั้งแยกรายวัน')}
                      </button>
                    </div>

                    {!isAdvancedSchedule ? (
                      <div className="grid grid-cols-2 gap-3">
                        <TimePickerInput
                          value={startTime}
                          onChange={setStartTime}
                          label={pick('Start Time', 'เวลาเริ่ม')}
                          popoverPosition="top"
                          align="left"
                          required
                          disabled={isSubmitting}
                        />
                        <TimePickerInput
                          value={endTime}
                          onChange={setEndTime}
                          label={pick('End Time', 'เวลาจบ')}
                          popoverPosition="top"
                          align="right"
                          required
                          disabled={isSubmitting}
                        />
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {scheduledDays.length === 0 ? (
                          <p className="text-xs text-amber-700 font-medium bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                            {pick(
                              'Select at least one day above to set custom per-day times.',
                              'กรุณาเลือกอย่างน้อย 1 วันด้านบนก่อนตั้งเวลาแยกรายวัน'
                            )}
                          </p>
                        ) : (
                          ORDERED_DAYS_MON_FIRST.filter((dayId) =>
                            scheduledDays.includes(dayId)
                          ).map((dayId) => {
                            const daySlots =
                              customSchedule[dayId] && customSchedule[dayId].length > 0
                                ? customSchedule[dayId]
                                : [{ startTime, endTime }];

                            return (
                              <div
                                key={dayId}
                                className="p-3 rounded-xl bg-slate-50/80 border border-purple-200/75 space-y-2"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-extrabold text-purple-800">
                                    {lang === 'th' ? `วัน${weekdayFull[dayId]}` : weekdayFull[dayId]}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => addSlot(dayId)}
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-600 hover:text-purple-800 transition"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    {pick('Add Slot', 'เพิ่มช่วงเวลา')}
                                  </button>
                                </div>

                                <div className="space-y-2">
                                  {daySlots.map((slot, sIdx) => (
                                    <div key={sIdx} className="flex items-center gap-2">
                                      <div className="flex-1 grid grid-cols-2 gap-2">
                                        <TimePickerInput
                                          value={slot.startTime}
                                          onChange={(val) =>
                                            updateSlot(dayId, sIdx, 'startTime', val)
                                          }
                                          label={`${pick('Start', 'เริ่ม')} ${
                                            sIdx > 0 ? `#${sIdx + 1}` : ''
                                          }`}
                                          popoverPosition="top"
                                          align="left"
                                        />
                                        <TimePickerInput
                                          value={slot.endTime}
                                          onChange={(val) =>
                                            updateSlot(dayId, sIdx, 'endTime', val)
                                          }
                                          label={`${pick('End', 'จบ')} ${
                                            sIdx > 0 ? `#${sIdx + 1}` : ''
                                          }`}
                                          popoverPosition="top"
                                          align="right"
                                        />
                                      </div>
                                      {daySlots.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() => removeSlot(dayId, sIdx)}
                                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0 mt-4"
                                          title="Remove time slot"
                                        >
                                          <X className="w-4 h-4" />
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. Color & Routines Card */}
                <div className="p-3.5 sm:p-4 rounded-2xl bg-white border border-purple-200/80 shadow-xs space-y-4">
                  {/* Habit Color with Custom Picker */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-purple-600" />
                      <span>{pick('Habit Color', 'สีประจำกิจวัตร')}</span>
                    </label>
                    <div className="flex items-center flex-wrap gap-2">
                      {PASTEL_HABIT_COLORS.map((c) => {
                        const isSelected = habitColor.toUpperCase() === c.toUpperCase();
                        return (
                          <button
                            key={c}
                            type="button"
                            data-sound="switch"
                            onClick={() => setHabitColor(c)}
                            className={`h-7 w-7 rounded-full flex items-center justify-center transition-transform shrink-0 ${
                              isSelected
                                ? 'ring-2 ring-purple-600 ring-offset-2 scale-105'
                                : 'hover:scale-110 border border-black/10'
                            }`}
                            style={{ backgroundColor: c }}
                            aria-label={`Select color ${c}`}
                            disabled={isSubmitting}
                          >
                            {isSelected && (
                              <Check
                                className="w-3.5 h-3.5 stroke-[3]"
                                style={{ color: getSwatchIconColor(c) }}
                              />
                            )}
                          </button>
                        );
                      })}

                      {/* Custom Color Picker */}
                      <label
                        title={pick('Custom color', 'เลือกสีเอง')}
                        className={`h-7 w-7 rounded-full flex items-center justify-center cursor-pointer transition-transform shrink-0 border ${
                          isCustomHabitColor
                            ? 'ring-2 ring-purple-600 ring-offset-2 scale-105 border-transparent'
                            : 'bg-slate-100 border-purple-200 text-slate-600 hover:scale-110'
                        }`}
                        style={isCustomHabitColor ? { backgroundColor: habitColor } : undefined}
                      >
                        <Pipette
                          className="w-3.5 h-3.5"
                          style={
                            isCustomHabitColor
                              ? { color: getSwatchIconColor(habitColor) }
                              : undefined
                          }
                        />
                        <input
                          type="color"
                          value={habitColor}
                          onChange={(e) => setHabitColor(e.target.value.toUpperCase())}
                          disabled={isSubmitting}
                          className="sr-only"
                          aria-label={pick('Custom habit color', 'เลือกสีกิจวัตรเอง')}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Routines Multi-Select */}
                  <div className="pt-3 border-t border-purple-100/80 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 shrink-0">
                        <Layers className="w-3.5 h-3.5 text-purple-600" />
                        <span>{pick('Routines', 'Routine ที่ใช้งาน')}</span>
                      </label>
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                        <button
                          type="button"
                          data-sound="switch"
                          onClick={() => setHabitSetIds(sortedHabitSets.map((s) => s.id))}
                          className="text-purple-700 hover:underline transition"
                        >
                          {t.common.all}
                        </button>
                        <span className="text-purple-300">•</span>
                        <button
                          type="button"
                          data-sound="switch"
                          onClick={() => setHabitSetIds(activeSetId ? [activeSetId] : [])}
                          className="text-purple-700 hover:underline transition"
                        >
                          {pick('Active Only', 'เฉพาะปัจจุบัน')}
                        </button>
                        <span className="text-purple-300">•</span>
                        <span className="text-purple-600 font-bold tabular-nums">
                          {pick(
                            `${habitSetIds.length > 0 ? habitSetIds.length : 1} selected`,
                            `เลือก ${habitSetIds.length > 0 ? habitSetIds.length : 1}`
                          )}
                        </span>
                      </div>
                    </div>

                    {sortedHabitSets.length > 6 && (
                      <input
                        type="text"
                        value={routineSearchQuery}
                        onChange={(e) => setRoutineSearchQuery(e.target.value)}
                        placeholder={pick('Search routines...', 'ค้นหา Routine...')}
                        className="w-full h-8 px-2.5 bg-slate-50/70 border border-purple-200/90 rounded-lg text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-400"
                      />
                    )}

                    <div className="max-h-28 overflow-y-auto overscroll-contain touch-pan-y p-1.5 bg-slate-50/70 rounded-xl border border-purple-200/75 flex flex-wrap gap-1.5">
                      {sortedHabitSets
                        .filter((s) =>
                          s.name.toLowerCase().includes(routineSearchQuery.toLowerCase())
                        )
                        .map((s) => {
                          const isChecked =
                            habitSetIds.length > 0
                              ? habitSetIds.includes(s.id)
                              : s.id === activeSetId;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              data-sound="switch"
                              onClick={() => {
                                setHabitSetIds((prev) => {
                                  const effective = prev.length === 0 ? [activeSetId] : prev;
                                  if (effective.includes(s.id)) {
                                    const next = effective.filter((id) => id !== s.id);
                                    return next.length > 0 ? next : [activeSetId];
                                  }
                                  return [...effective, s.id];
                                });
                              }}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors border ${
                                isChecked
                                  ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white border-transparent shadow-2xs'
                                  : 'bg-white text-slate-700 border-purple-200 hover:border-purple-300'
                              }`}
                            >
                              <div
                                className={`w-2 h-2 rounded-full ${isChecked ? 'bg-white' : ''}`}
                                style={{
                                  backgroundColor: isChecked ? undefined : s.color || '#A78BFA',
                                }}
                              />
                              <span className="truncate max-w-[125px]">{s.name}</span>
                              {isChecked && <Check className="w-3 h-3 text-white shrink-0" />}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                </div>

                {/* 3. Collapsible Target Goal Card */}
                <div className="rounded-2xl bg-white border border-purple-200/80 shadow-xs overflow-hidden">
                  <button
                    type="button"
                    data-sound="switch"
                    onClick={() => setIsGoalExpanded((prev) => !prev)}
                    className="w-full px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-purple-50/40 transition-colors"
                  >
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5 min-w-0">
                      <Target className="w-4 h-4 text-purple-600 shrink-0" />
                      <span className="truncate">
                        {pick('Quantitative Goal', 'เป้าหมายเชิงปริมาณ')}
                      </span>
                      <span className="font-normal text-slate-400 shrink-0">
                        ({t.common.optional})
                      </span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {targetValue && targetValue > 0 && !isGoalExpanded && (
                        <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-bold tabular-nums">
                          {targetValue} {targetUnit?.trim() || ''}
                        </span>
                      )}
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform ${
                          isGoalExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  <SmoothCollapse isOpen={isGoalExpanded}>
                    <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-2 border-t border-purple-100/80 space-y-2.5">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                            {pick('Target Value', 'จำนวนเป้าหมาย')}
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={targetValue ?? ''}
                            onChange={(e) =>
                              setTargetValue(
                                e.target.value
                                  ? Math.max(1, parseInt(e.target.value, 10))
                                  : undefined
                              )
                            }
                            placeholder={pick('e.g. 5', 'เช่น 5')}
                            className="w-full h-9 rounded-xl border border-purple-200/90 bg-slate-50/70 px-3 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                            {pick('Unit', 'หน่วย')}
                          </label>
                          <input
                            type="text"
                            value={targetUnit ?? ''}
                            onChange={(e) => setTargetUnit(e.target.value)}
                            placeholder={pick('e.g. videos, pages', 'เช่น คลิป, หน้า')}
                            className="w-full h-9 rounded-xl border border-purple-200/90 bg-slate-50/70 px-3 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </SmoothCollapse>
                </div>

                {/* 4. Collapsible Link Smart Chip Card */}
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
                      <span className="font-normal text-slate-400 shrink-0">
                        ({t.common.optional})
                      </span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {linkUrl.trim() && !isLinkExpanded && (
                        <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-bold max-w-[120px] truncate">
                          {linkLabel || pick('Attached', 'แนบแล้ว')}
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
                    <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-2 border-t border-purple-100/80 space-y-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="url"
                          value={linkUrl}
                          onChange={(e) => handleLinkUrlChange(e.target.value)}
                          placeholder={pick(
                            'Paste URL (YouTube, Notion, study course...)',
                            'วางลิงก์ URL (เช่น YouTube, Notion, ชีทเรียน...)'
                          )}
                          className="flex-1 min-w-0 h-9 rounded-xl border border-purple-200/90 bg-slate-50/70 px-3 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                          disabled={isSubmitting}
                        />
                        {linkUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setLinkUrl('');
                              setLinkLabel('');
                              setLinkIcon('link');
                            }}
                            className="text-xs font-bold text-rose-600 hover:underline shrink-0"
                          >
                            {t.common.clear}
                          </button>
                        )}
                      </div>

                      <SmoothCollapse isOpen={linkUrl.trim() !== ''}>
                        <div className="space-y-2.5 pt-2 border-t border-purple-100/70">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                              {pick('Display Text (Label)', 'ข้อความที่แสดง')}
                            </label>
                            <input
                              type="text"
                              value={linkLabel}
                              onChange={(e) => setLinkLabel(e.target.value)}
                              placeholder={pick(
                                'Display text (e.g. Workout Video)',
                                'ชื่อเรียกสั้น ๆ ของลิงก์ (เช่น คลิปออกกำลังกาย)'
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
                                const isSelected = (linkIcon || 'link') === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    data-sound="switch"
                                    onClick={() => setLinkIcon(opt.id)}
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
                                url: linkUrl,
                                label: linkLabel,
                                icon: linkIcon,
                              }}
                            />
                          </div>
                        </div>
                      </SmoothCollapse>
                    </div>
                  </SmoothCollapse>
                </div>
              </>
            )}
          </div>

          {/* Compact Side-by-Side Footer */}
          <div className="grid grid-cols-2 gap-2.5 px-4 py-3 sm:px-5 sm:py-3.5 bg-white border-t border-purple-100 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-10 sm:h-11 px-4 rounded-xl border border-slate-200 bg-slate-100 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-200 transition-colors"
              disabled={isSubmitting}
            >
              {t.common.cancel}
            </button>
            {isLibraryTab ? (
              <button
                type="button"
                onClick={handleAddExistingSubmit}
                disabled={isSubmitting || selectedExistingIds.length === 0}
                className="h-10 sm:h-11 px-4 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white text-xs sm:text-sm font-bold hover:brightness-105 transition shadow-md shadow-purple-500/25 disabled:opacity-50"
              >
                {isSubmitting
                  ? t.common.adding
                  : selectedExistingIds.length > 0
                  ? pick(
                      `Add ${selectedExistingIds.length} Habit${selectedExistingIds.length > 1 ? 's' : ''}`,
                      `เพิ่ม ${selectedExistingIds.length} กิจวัตร`
                    )
                  : pick('Select Habit(s)', 'เลือกกิจวัตร')}
              </button>
            ) : (
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-10 sm:h-11 px-4 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white text-xs sm:text-sm font-bold hover:brightness-105 transition shadow-md shadow-purple-500/25 disabled:opacity-50"
              >
                {isSubmitting
                  ? isEdit
                    ? t.common.saving
                    : t.common.creating
                  : isEdit
                  ? t.common.saveChanges
                  : pick('Create Habit', 'สร้างกิจวัตร')}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
