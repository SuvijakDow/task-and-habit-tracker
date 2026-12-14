import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  Check,
  Clock,
  Flame,
  Layers,
  Library,
  Palette,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { DailyHabit, HabitSet, RoutineHabitConfig, TaskLinkChip, TimeSlot, getHabitSetIds } from '@/types';
import { ALL_WEEKDAYS } from '@/constants/defaults';
import { PASTEL_HABIT_COLORS } from '@/constants/colors';
import { getHabitColorHex } from '@/utils/colorUtils';
import {
  getHabitConfigForRoutine,
  sanitizeRoutineConfig,
} from '@/utils/habitSchedule';
import { calculateStreak } from '@/utils/habitStats';
import { TimePickerInput } from '@/components/ui/TimePickerInput';
import { CHIP_ICON_OPTIONS, TaskSmartChip, autoDetectLinkChip } from '@/components/tasks/TaskSmartChip';
import { useLanguage } from '@/context/LanguageContext';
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
      .sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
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
      setTitle(initialHabit.title);
      setScheduledDays(effectiveCfg.scheduledDays || [...ALL_WEEKDAYS]);
      setStartTime(effectiveCfg.startTime || '09:00');
      setEndTime(effectiveCfg.endTime || '10:00');
      setHabitColor(getHabitColorHex(initialHabit, allHabits));
      const currentSetIds = getHabitSetIds(initialHabit);
      setHabitSetIds(currentSetIds.length > 0 ? currentSetIds : activeSetId ? [activeSetId] : []);
      setTargetValue(effectiveCfg.targetValue);
      setTargetUnit(effectiveCfg.targetUnit);
      setLinkUrl(initialHabit.linkChip?.url || '');
      setLinkLabel(initialHabit.linkChip?.label || '');
      setLinkIcon(initialHabit.linkChip?.icon || 'link');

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

  if (!isOpen) return null;

  const isEdit = mode === 'edit';
  const showLibraryToggle = !isEdit && Boolean(onAddExisting) && availableLibraryHabits.length > 0;
  const isLibraryTab = showLibraryToggle && addTab === 'existing';
  const isSharedAcrossRoutines =
    isEdit && Boolean(initialHabit && getHabitSetIds(initialHabit).length > 1);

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
          if (singleSelectedLibraryHabit && habit.id === singleSelectedLibraryHabit.id && customizeExisting) {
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
          // Default: inherit the habit's latest schedule from its first routine or base config
          const firstRoutineId = getHabitSetIds(habit)[0];
          return {
            habit,
            config: getHabitConfigForRoutine(habit, firstRoutineId),
          };
        });

      await onAddExisting(selections);
    } catch (err) {
      setError('Failed to add existing habit(s). Please try again.');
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
      setError(isEdit ? 'Failed to save habit. Please try again.' : 'Failed to add habit. Please try again.');
      console.error(isEdit ? 'Error saving habit:' : 'Error adding habit:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      className={`fixed inset-0 bg-slate-950/65 flex items-end sm:items-center justify-center ${
        isEdit ? 'z-[10000]' : 'z-[9999]'
      } p-0 sm:p-4`}
    >
      <div className="modal-enter w-full sm:max-w-lg h-dvh sm:h-[85vh] max-h-dvh sm:max-h-[750px] flex flex-col bg-white border border-purple-100/80 rounded-none sm:rounded-3xl shadow-[0_24px_56px_rgba(120,87,255,0.28)] overflow-hidden">
        <form onSubmit={handleFormSubmit} className="flex flex-col h-full min-h-0">
          {/* Header */}
          <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-purple-100/80 bg-purple-50/50 shrink-0 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-xl font-bold text-gray-900 flex items-center gap-2 min-w-0">
                {isEdit ? (
                  <>
                    <Pencil className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-purple-600 shrink-0" />
                    <span className="truncate">{pick('Edit Habit', 'แก้ไขกิจวัตร')}</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-5 h-5 text-purple-600 shrink-0" />
                    <span className="truncate">{t.habits.addHabit}</span>
                  </>
                )}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="h-8 w-8 rounded-full text-gray-400 hover:text-gray-700 hover:bg-white transition flex items-center justify-center shrink-0"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Clean Segmented Toggle: Create New vs From Library (Add mode only) */}
            {showLibraryToggle && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-purple-100/80">
                <button
                  type="button"
                  data-sound="switch"
                  onClick={() => {
                    setAddTab('new');
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                    addTab === 'new'
                      ? 'bg-white text-purple-700 shadow-xs'
                      : 'text-purple-900/65 hover:text-purple-900'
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
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                    addTab === 'existing'
                      ? 'bg-white text-purple-700 shadow-xs'
                      : 'text-purple-900/65 hover:text-purple-900'
                  }`}
                >
                  <Library className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.habits.fromLibrary}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      addTab === 'existing'
                        ? 'bg-purple-100 text-purple-700'
                        : 'bg-purple-200/70 text-purple-800'
                    }`}
                  >
                    {availableLibraryHabits.length}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Scrollable Form Body */}
          <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-5 space-y-4">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-800 text-sm">
                {error}
              </div>
            )}

            {isLibraryTab ? (
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-2 rounded-2xl bg-purple-50/70 border border-purple-100 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-purple-950">
                      {pick('Reuse habits in ', 'ดึงกิจวัตรมาใช้ใน ')}
                      <span className="text-purple-700">{activeSet?.name || pick('this routine', 'Routine นี้')}</span>
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {pick(
                        'Keeps your streak & heatmap continuous with its own independent schedule.',
                        'Streak และ Heatmap ต่อเนื่องตลอดชีพ พร้อมตั้งเวลาแยกเฉพาะ Routine นี้ได้'
                      )}
                    </p>
                  </div>
                </div>

                {availableLibraryHabits.length > 5 && (
                  <div className="relative">
                    <Search className="w-4 h-4 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={librarySearch}
                      onChange={(e) => setLibrarySearch(e.target.value)}
                      placeholder={pick('Search existing habits...', 'ค้นหากิจวัตรที่มีอยู่...')}
                      className="w-full h-9 pl-9 pr-8 rounded-xl bg-purple-50/60 border border-purple-200/80 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-purple-500 focus:outline-none"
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
                  <div className="py-8 text-center text-xs font-semibold text-slate-500">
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
                          className={`w-full text-left rounded-2xl border p-3 transition-all flex items-center gap-3 ${
                            isSelected
                              ? 'bg-purple-50/90 border-purple-400 ring-2 ring-purple-400/25 shadow-xs'
                              : 'bg-white border-purple-100/90 hover:border-purple-300 hover:bg-purple-50/30'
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
                  <div className="pt-1 space-y-3">
                    <button
                      type="button"
                      data-sound="switch"
                      onClick={() => setCustomizeExisting((prev) => !prev)}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold border transition ${
                        customizeExisting
                          ? 'bg-purple-600 text-white border-transparent shadow-xs'
                          : 'bg-purple-50/70 text-purple-800 border-purple-200/80 hover:bg-purple-100/70'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {t.habits.customizeScheduleFor} {activeSet?.name || pick('this routine', 'Routine นี้')}
                        </span>
                      </span>
                      <span className="text-[11px] opacity-90 shrink-0">
                        {customizeExisting ? t.habits.hide : t.common.optional}
                      </span>
                    </button>

                    {customizeExisting && (
                      <div className="space-y-3 p-3.5 rounded-2xl bg-purple-50/60 border border-purple-100">
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-bold text-purple-900">{pick('Days', 'วันที่ทำ')}</span>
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
                                <span className="flex min-h-[32px] items-center justify-center rounded-xl border border-purple-200 bg-white text-[10px] sm:text-xs font-medium text-purple-900 peer-checked:border-transparent peer-checked:bg-gradient-to-r peer-checked:from-purple-600 peer-checked:to-pink-500 peer-checked:text-white peer-checked:font-bold">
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
                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                              {pick('Target Value (Optional)', 'เป้าหมาย (ไม่บังคับ)')}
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
                              className="w-full min-h-[36px] rounded-xl border border-purple-200 bg-white px-3 py-1 text-xs text-gray-800 focus:border-purple-500 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                              {pick('Unit', 'หน่วย')}
                            </label>
                            <input
                              type="text"
                              value={targetUnit ?? ''}
                              onChange={(e) => setTargetUnit(e.target.value)}
                              placeholder={pick('e.g. pages, mins', 'เช่น หน้า, นาที')}
                              className="w-full min-h-[36px] rounded-xl border border-purple-200 bg-white px-3 py-1 text-xs text-gray-800 focus:border-purple-500 focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <>

            {/* Habit Title */}
            <div>
              <label htmlFor="habit-form-title" className="block text-xs font-semibold text-gray-700 mb-1">
                {pick('Habit Name *', 'ชื่อกิจวัตร *')}
              </label>
              <input
                id="habit-form-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={pick('e.g., Morning Exercise, Read 30 mins', 'เช่น ออกกำลังกาย, อ่านหนังสือ 30 นาที')}
                className="w-full min-h-[42px] rounded-xl border border-purple-200 bg-white px-3.5 py-2 text-sm text-gray-800 placeholder:text-gray-400 shadow-2xs transition focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                disabled={isSubmitting}
                autoFocus={!isEdit}
              />
            </div>

            {/* Link Smart Chip Section (Optional) */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-purple-50/50 border border-purple-100/90 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  {pick('Link Smart Chip', 'แนบลิงก์ Smart Chip')} <span className="font-normal text-purple-600">({t.common.optional})</span>
                </label>
                {linkUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setLinkUrl('');
                      setLinkLabel('');
                      setLinkIcon('link');
                    }}
                    className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:underline"
                  >
                    {t.common.clear}
                  </button>
                )}
              </div>

              <div>
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => handleLinkUrlChange(e.target.value)}
                  placeholder={pick('Paste URL (e.g. YouTube workout, Notion notes, study course...)', 'วางลิงก์ URL (เช่น YouTube, Notion, ชีทเรียน...)')}
                  className="w-full min-h-[38px] rounded-xl border border-purple-200 bg-white px-3.5 py-1.5 text-xs sm:text-sm text-gray-800 placeholder:text-gray-400 shadow-2xs transition focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                  disabled={isSubmitting}
                />
              </div>

              {linkUrl.trim() !== '' && (
                <div className="space-y-2 pt-1 border-t border-purple-100/70">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                      {pick('Display Text (Label)', 'ข้อความที่แสดง')}
                    </label>
                    <input
                      type="text"
                      value={linkLabel}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      placeholder={pick('Display text for link (e.g. Workout Video)', 'ชื่อเรียกสั้น ๆ ของลิงก์ (เช่น คลิปออกกำลังกาย)')}
                      className="w-full min-h-[36px] rounded-xl border border-purple-200 bg-white px-3 py-1 text-xs text-gray-800 placeholder:text-gray-400 shadow-2xs transition focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                      disabled={isSubmitting}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1.5">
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
                            onClick={() => setLinkIcon(opt.id)}
                            className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-xl text-xs transition-all ${
                              isSelected
                                ? 'bg-purple-600 text-white shadow-xs font-semibold'
                                : 'bg-white text-gray-700 hover:bg-purple-100/80 border border-purple-200/90 font-medium'
                            }`}
                          >
                            <IconComp className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate text-center">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live Chip Preview */}
                  <div className="pt-1.5 flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-gray-500">{t.common.preview}:</span>
                    <TaskSmartChip
                      chip={{
                        url: linkUrl,
                        label: linkLabel,
                        icon: linkIcon,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Routines (Multi-Select) */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-purple-50/60 border border-purple-100/90 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-purple-900 flex items-center gap-1.5 shrink-0">
                  <Layers className="w-4 h-4 text-purple-700" />
                  {pick('Routines (Presets)', 'Routine ที่ใช้งาน')}
                </label>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setHabitSetIds(sortedHabitSets.map((s) => s.id))}
                    className="text-purple-700 hover:text-purple-900 hover:underline transition"
                  >
                    {t.common.all}
                  </button>
                  <span className="text-purple-300">•</span>
                  <button
                    type="button"
                    onClick={() => setHabitSetIds(activeSetId ? [activeSetId] : [])}
                    className="text-purple-700 hover:text-purple-900 hover:underline transition"
                  >
                    {pick('Active Only', 'เฉพาะปัจจุบัน')}
                  </button>
                  <span className="text-purple-300">•</span>
                  <span className="text-purple-600 font-bold">
                    {pick(
                      `${habitSetIds.length > 0 ? habitSetIds.length : 1} selected`,
                      `เลือก ${habitSetIds.length > 0 ? habitSetIds.length : 1}`
                    )}
                  </span>
                </div>
              </div>
              <p className="text-[11px] font-medium text-gray-500">
                {pick('Select routines this habit belongs to (can select multiple)', 'เลือก Routine ที่จะให้กิจวัตรนี้แสดง (เลือกได้หลายอัน)')}
              </p>

              {sortedHabitSets.length > 6 && (
                <input
                  type="text"
                  value={routineSearchQuery}
                  onChange={(e) => setRoutineSearchQuery(e.target.value)}
                  placeholder="Search routines..."
                  className="w-full min-h-[30px] px-2.5 py-1 bg-white border border-purple-200/90 rounded-lg text-xs font-medium text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-purple-400"
                />
              )}

              <div className="max-h-32 overflow-y-auto overscroll-contain touch-pan-y p-1.5 bg-white/80 rounded-xl border border-purple-200/80 flex flex-wrap gap-1.5">
                {sortedHabitSets
                  .filter((s) => s.name.toLowerCase().includes(routineSearchQuery.toLowerCase()))
                  .map((s) => {
                    const isChecked =
                      habitSetIds.length > 0 ? habitSetIds.includes(s.id) : s.id === activeSetId;
                    return (
                      <button
                        key={s.id}
                        type="button"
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
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all border ${
                          isChecked
                            ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white border-transparent shadow-2xs scale-[1.01]'
                            : 'bg-white text-gray-700 border-purple-200 hover:border-purple-300'
                        }`}
                      >
                        <div
                          className={`w-2 h-2 rounded-full ${isChecked ? 'bg-white' : ''}`}
                          style={{ backgroundColor: isChecked ? undefined : s.color || '#A78BFA' }}
                        />
                        <span className="truncate max-w-[120px]">{s.name}</span>
                        {isChecked && <Check className="w-3 h-3 text-white shrink-0 ml-0.5" />}
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Per-routine context banner when editing a shared habit */}
            {isSharedAcrossRoutines && activeSet && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-purple-100/75 border border-purple-200/80 text-purple-950">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: activeSet.color || '#A78BFA' }}
                />
                <p className="text-[11px] font-semibold truncate">
                  {pick('Schedule & goal apply to ', 'เวลาและเป้าหมายมีผลเฉพาะ ')}
                  <span className="font-extrabold text-purple-800">{activeSet.name}</span>
                  {pick(' only', ' เท่านั้น')}
                </p>
              </div>
            )}

            {/* Schedule Section */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-purple-50/60 border border-purple-100/90 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-purple-700" />
                  {pick('Schedule', 'วันที่ทำ')}
                </label>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setScheduledDays([...ALL_WEEKDAYS])}
                    className="text-purple-700 hover:text-purple-900 hover:underline transition"
                  >
                    {pick('All Days', 'ทุกวัน')}
                  </button>
                  <span className="text-purple-300">•</span>
                  <button
                    type="button"
                    onClick={() => setScheduledDays([1, 2, 3, 4, 5])}
                    className="text-purple-700 hover:text-purple-900 hover:underline transition"
                  >
                    {pick('Weekdays', 'จ.–ศ.')}
                  </button>
                  <span className="text-purple-300">•</span>
                  <button
                    type="button"
                    onClick={() => setScheduledDays([])}
                    className="text-gray-500 hover:text-rose-600 hover:underline transition"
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
                          setScheduledDays((prev) => [...prev, index].sort((a, b) => a - b));
                        } else {
                          setScheduledDays((prev) => prev.filter((d) => d !== index));
                        }
                      }}
                      className="peer sr-only"
                    />
                    <span className="flex min-h-[32px] sm:min-h-[38px] items-center justify-center rounded-xl border border-purple-200/90 bg-white text-[10px] sm:text-xs font-medium text-purple-900 shadow-2xs transition-all hover:bg-purple-50/80 hover:border-purple-300 peer-checked:border-transparent peer-checked:bg-gradient-to-r peer-checked:from-purple-600 peer-checked:to-pink-500 peer-checked:bg-purple-600 peer-checked:text-white peer-checked:font-bold peer-checked:shadow-md">
                      {day}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Time & Schedule Section */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-purple-50/60 border border-purple-100/90 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-purple-700" />
                    {pick('Time & Slots', 'ช่วงเวลา')}
                  </span>
                  <p className="text-[11px] text-gray-500 font-medium">{pick('Single or per-day custom times', 'ตั้งเวลาเดียว หรือกำหนดแยกแต่ละวัน')}</p>
                </div>
                <button
                  type="button"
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
                  className={`px-2 py-1 sm:px-2.5 rounded-lg text-[11px] font-extrabold transition-all border ${
                    isAdvancedSchedule
                      ? 'bg-purple-600 text-white border-transparent shadow-xs'
                      : 'bg-white text-purple-700 border-purple-200 hover:bg-purple-50'
                  }`}
                >
                  {isAdvancedSchedule ? (
                    <>
                      <span className="hidden sm:inline">{pick('✓ Custom Per-Day', '✓ กำหนดแยกรายวัน')}</span>
                      <span className="sm:hidden">{pick('✓ Custom', '✓ แยกรายวัน')}</span>
                    </>
                  ) : (
                    <>
                      <span className="hidden sm:inline">{pick('+ Custom Per-Day', '+ กำหนดแยกรายวัน')}</span>
                      <span className="sm:hidden">{pick('+ Custom', '+ แยกรายวัน')}</span>
                    </>
                  )}
                </button>
              </div>

              {!isAdvancedSchedule ? (
                <div className="grid grid-cols-2 gap-3 pt-0.5">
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
                <div className="space-y-3 pt-1">
                  {scheduledDays.length === 0 ? (
                    <p className="text-xs text-amber-700 font-medium bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                      {pick('Please select at least one day in Schedule above to add custom times.', 'กรุณาเลือกอย่างน้อย 1 วันด้านบนก่อนตั้งเวลาแยกรายวัน')}
                    </p>
                  ) : (
                    ORDERED_DAYS_MON_FIRST.filter((dayId) => scheduledDays.includes(dayId)).map(
                      (dayId) => {
                        const daySlots =
                          customSchedule[dayId] && customSchedule[dayId].length > 0
                            ? customSchedule[dayId]
                            : [{ startTime, endTime }];

                        return (
                          <div
                            key={dayId}
                            className="p-3 rounded-xl bg-white border border-purple-200/80 space-y-2 shadow-2xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-extrabold text-purple-900">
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
                                      onChange={(val) => updateSlot(dayId, sIdx, 'startTime', val)}
                                      label={`${pick('Start', 'เริ่ม')} ${sIdx > 0 ? `#${sIdx + 1}` : ''}`}
                                      popoverPosition="top"
                                      align="left"
                                    />
                                    <TimePickerInput
                                      value={slot.endTime}
                                      onChange={(val) => updateSlot(dayId, sIdx, 'endTime', val)}
                                      label={`${pick('End', 'จบ')} ${sIdx > 0 ? `#${sIdx + 1}` : ''}`}
                                      popoverPosition="top"
                                      align="right"
                                    />
                                  </div>
                                  {daySlots.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => removeSlot(dayId, sIdx)}
                                      className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0 mt-4"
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
                      }
                    )
                  )}
                </div>
              )}
            </div>

            {/* Color Selection */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-purple-50/60 border border-purple-100/90 space-y-2">
              <label className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-purple-700" />
                {pick('Habit Color', 'สีประจำกิจวัตร')}
              </label>
              <div className="grid grid-cols-9 gap-1 sm:gap-2.5 justify-items-center pt-0.5">
                {PASTEL_HABIT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setHabitColor(c)}
                    className={`h-6 w-6 sm:h-8 sm:w-8 rounded-full border-2 transition-all flex items-center justify-center shrink-0 ${
                      habitColor === c
                        ? 'border-purple-600 scale-110 shadow-md ring-2 ring-purple-400/40'
                        : 'border-white/80 hover:scale-105'
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`Select color ${c}`}
                    disabled={isSubmitting}
                  >
                    {habitColor === c && (
                      <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white drop-shadow-xs" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Goal (Optional) */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-purple-50/60 border border-purple-100/90 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-purple-900 flex items-center gap-1.5 shrink-0">
                  <Target className="w-4 h-4 text-purple-700" />
                  {pick('Quantitative Target Goal', 'เป้าหมายเชิงปริมาณ')} <span className="font-normal text-purple-600">({t.common.optional})</span>
                </label>
                <span className="text-[11px] font-medium text-purple-600 truncate text-right">
                  {pick('e.g. 5 videos, 10 pages', 'เช่น 5 คลิป, 10 หน้า')}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    {pick('Target Value', 'จำนวนเป้าหมาย')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={targetValue ?? ''}
                    onChange={(e) =>
                      setTargetValue(e.target.value ? Math.max(1, parseInt(e.target.value, 10)) : undefined)
                    }
                    placeholder={pick('e.g. 5', 'เช่น 5')}
                    className="w-full min-h-[38px] rounded-xl border border-purple-200 bg-white px-3 py-1.5 text-xs sm:text-sm text-gray-800 focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">{pick('Unit', 'หน่วย')}</label>
                  <input
                    type="text"
                    value={targetUnit ?? ''}
                    onChange={(e) => setTargetUnit(e.target.value)}
                    placeholder={pick('e.g. videos, pages', 'เช่น คลิป, หน้า')}
                    className="w-full min-h-[38px] rounded-xl border border-purple-200 bg-white px-3 py-1.5 text-xs sm:text-sm text-gray-800 focus:border-purple-500 focus:ring-2 focus:ring-purple-400/30 focus:outline-none"
                  />
                </div>
              </div>
            </div>
              </>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3 p-4 sm:p-5 bg-purple-50/50 border-t border-purple-100/80 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-1/2 min-h-[42px] px-4 py-2.5 rounded-xl border border-purple-200 bg-white text-xs sm:text-sm font-semibold text-purple-700 hover:bg-purple-50 transition"
              disabled={isSubmitting}
            >
              {t.common.cancel}
            </button>
            {isLibraryTab ? (
              <button
                type="button"
                onClick={handleAddExistingSubmit}
                disabled={isSubmitting || selectedExistingIds.length === 0}
                className="w-full sm:w-1/2 min-h-[42px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 text-white text-xs sm:text-sm font-semibold hover:from-purple-700 hover:to-pink-600 transition shadow-md shadow-purple-500/20 disabled:opacity-50"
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
                className="w-full sm:w-1/2 min-h-[42px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 text-white text-xs sm:text-sm font-semibold hover:from-purple-700 hover:to-pink-600 transition shadow-md shadow-purple-500/20 disabled:opacity-50"
              >
                {isSubmitting ? (isEdit ? t.common.saving : t.common.creating) : isEdit ? t.common.saveChanges : pick('Create Habit', 'สร้างกิจวัตร')}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
