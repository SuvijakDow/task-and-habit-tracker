import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  GitMerge,
  Layers,
  Pencil,
  Pipette,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { DailyHabit, HabitSet, getHabitSetIds, sortByCreationAndOrder } from '@/types';
import { PRESET_SWATCH_COLORS } from '@/constants/colors';
import { getHabitConfigForRoutine } from '@/utils/habitSchedule';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CustomSelect, CustomSelectOption } from '@/components/ui/CustomSelect';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { useLanguage } from '@/context/LanguageContext';
import { useModalTransition } from '@/hooks/useModalTransition';

interface ManageHabitSetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  habitSets: HabitSet[];
  habits?: DailyHabit[];
  activeSetId: string;
  onSelectActiveSet: (setId: string) => Promise<void>;
  onCreateSet: (name: string, color?: string, copyFromSetId?: string) => Promise<void>;
  onUpdateSet: (setId: string, updates: Partial<Pick<HabitSet, 'name' | 'color'>>) => Promise<void>;
  onDeleteSet: (setId: string) => Promise<void>;
  onReorderSets?: (orderedIds: string[]) => Promise<void>;
  onMergeDuplicateGroup?: (primary: DailyHabit, duplicates: DailyHabit[]) => Promise<void>;
}

const getSwatchIconColor = (hex: string): string => {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0f172a' : '#ffffff';
};

export const ManageHabitSetsModal: React.FC<ManageHabitSetsModalProps> = React.memo(({
  isOpen,
  onClose,
  habitSets,
  habits = [],
  activeSetId,
  onSelectActiveSet,
  onCreateSet,
  onUpdateSet,
  onDeleteSet,
  onReorderSets,
  onMergeDuplicateGroup,
}) => {
  const { t, pick } = useLanguage();
  const [newSetName, setNewSetName] = useState('');
  const [newSetColor, setNewSetColor] = useState<string>('#C084FC');
  const [copyFromSetId, setCopyFromSetId] = useState<string>('');
  const [isCreating, setIsCreating] = useState(false);
  const [isMergeView, setIsMergeView] = useState(false);
  const [mergingKey, setMergingKey] = useState<string | null>(null);
  const [editingSetId, setEditingSetId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#C084FC');
  const [deletingSet, setDeletingSet] = useState<HabitSet | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sortedHabitSets = useMemo(() => sortByCreationAndOrder(habitSets), [habitSets]);

  const handleMoveSet = async (index: number, direction: -1 | 1) => {
    if (!onReorderSets) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sortedHabitSets.length) return;
    const nextIds = sortedHabitSets.map((s) => s.id);
    const temp = nextIds[index];
    nextIds[index] = nextIds[targetIndex];
    nextIds[targetIndex] = temp;
    await onReorderSets(nextIds);
  };

  const setMap = useMemo(() => {
    const map = new Map<string, HabitSet>();
    habitSets.forEach((s) => map.set(s.id, s));
    return map;
  }, [habitSets]);

  const habitCountBySet = useMemo(() => {
    const counts = new Map<string, number>();
    habits.forEach((h) => {
      getHabitSetIds(h).forEach((sId) => {
        counts.set(sId, (counts.get(sId) || 0) + 1);
      });
    });
    return counts;
  }, [habits]);

  // Detect habits sharing the exact same normalized name across the account
  const duplicateGroups = useMemo(() => {
    const byName = new Map<string, DailyHabit[]>();
    habits.forEach((h) => {
      const key = h.title.trim().toLowerCase();
      if (!key) return;
      const list = byName.get(key) || [];
      list.push(h);
      byName.set(key, list);
    });

    return Array.from(byName.entries())
      .filter(([, list]) => list.length > 1)
      .map(([key, list]) => {
        const sorted = [...list].sort((a, b) => {
          const aInActive = getHabitSetIds(a).includes(activeSetId) ? 1 : 0;
          const bInActive = getHabitSetIds(b).includes(activeSetId) ? 1 : 0;
          if (bInActive !== aInActive) return bInActive - aInActive;
          return (b.completedDates?.length || 0) - (a.completedDates?.length || 0);
        });
        return {
          key,
          title: sorted[0].title,
          primary: sorted[0],
          duplicates: sorted.slice(1),
          items: sorted,
        };
      })
      .sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
  }, [habits, activeSetId]);

  // Reset transient state on open
  useEffect(() => {
    if (!isOpen) return;
    setEditingSetId(null);
    setIsCreating(false);
    setIsMergeView(false);
    setDeletingSet(null);
    setNewSetName('');
    setNewSetColor('#C084FC');
    setCopyFromSetId('');
  }, [isOpen]);

  // Close cleanly on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || isSubmitting || mergingKey !== null) return;
      if (deletingSet) {
        setDeletingSet(null);
      } else if (isMergeView) {
        setIsMergeView(false);
      } else if (editingSetId) {
        setEditingSetId(null);
      } else if (isCreating) {
        setIsCreating(false);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, mergingKey, deletingSet, isMergeView, editingSetId, isCreating, onClose]);

  const { shouldRender, backdropClass, panelClass } = useModalTransition(isOpen);
  if (!shouldRender) return null;

  const isCustomCreateColor = !PRESET_SWATCH_COLORS.some(
    (c) => c.toUpperCase() === newSetColor.toUpperCase()
  );
  const isCustomEditColor = !PRESET_SWATCH_COLORS.some(
    (c) => c.toUpperCase() === editColor.toUpperCase()
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSetName.trim()) return;
    try {
      setIsSubmitting(true);
      await onCreateSet(newSetName.trim(), newSetColor.toUpperCase(), copyFromSetId || undefined);
      setNewSetName('');
      setNewSetColor('#C084FC');
      setCopyFromSetId('');
      setIsCreating(false);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMergeOne = async (group: (typeof duplicateGroups)[number]) => {
    if (!onMergeDuplicateGroup) return;
    try {
      setMergingKey(group.key);
      await onMergeDuplicateGroup(group.primary, group.duplicates);
    } catch (err) {
      console.error(err);
    } finally {
      setMergingKey(null);
    }
  };

  const handleMergeAll = async () => {
    if (!onMergeDuplicateGroup || duplicateGroups.length === 0) return;
    try {
      setMergingKey('__all__');
      for (const group of duplicateGroups) {
        await onMergeDuplicateGroup(group.primary, group.duplicates);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setMergingKey(null);
    }
  };

  const handleSaveEdit = async (setId: string) => {
    if (!editName.trim()) return;
    try {
      setIsSubmitting(true);
      await onUpdateSet(setId, { name: editName.trim(), color: editColor.toUpperCase() });
      setEditingSetId(null);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderColorPicker = (
    selectedColor: string,
    onSelect: (hex: string) => void,
    isCustom: boolean
  ) => (
    <div className="grid grid-cols-[repeat(13,minmax(0,1fr))] gap-1 sm:gap-1.5 items-center max-w-[440px] py-0.5">
      {PRESET_SWATCH_COLORS.map((swatch) => {
        const isSelected = selectedColor.toUpperCase() === swatch.toUpperCase();
        return (
          <button
            key={swatch}
            type="button"
            disabled={isSubmitting}
            onClick={() => onSelect(swatch)}
            aria-label={`Select ${swatch}`}
            className={`w-full max-w-[28px] aspect-square mx-auto rounded-full transition-all flex items-center justify-center ${
              isSelected
                ? 'ring-2 ring-purple-600 ring-offset-1 scale-105 shadow-xs'
                : 'hover:scale-110 ring-1 ring-black/10'
            }`}
            style={{ backgroundColor: swatch }}
          >
            {isSelected && (
              <Check
                className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3]"
                style={{ color: getSwatchIconColor(swatch) }}
              />
            )}
          </button>
        );
      })}

      {/* Custom Color Picker (Pipette) */}
      <label
        title={pick('Custom color', 'เลือกสีเอง')}
        className={`relative w-full max-w-[28px] aspect-square mx-auto rounded-full cursor-pointer transition-all flex items-center justify-center border-2 ${
          isCustom
            ? 'border-purple-600 ring-2 ring-purple-400/50 scale-105 shadow-xs'
            : 'border-dashed border-purple-300 bg-purple-50 hover:border-purple-500 hover:bg-purple-100/70'
        }`}
        style={isCustom ? { backgroundColor: selectedColor } : undefined}
      >
        <input
          type="color"
          value={selectedColor}
          disabled={isSubmitting}
          onChange={(e) => onSelect(e.target.value.toUpperCase())}
          className="sr-only"
          aria-label={pick('Custom color', 'เลือกสีเอง')}
        />
        <Pipette
          className="w-3 h-3 sm:w-3.5 sm:h-3.5"
          style={{ color: isCustom ? getSwatchIconColor(selectedColor) : '#7c3aed' }}
        />
      </label>
    </div>
  );

  const deletingSetHabitCount = deletingSet ? habitCountBySet.get(deletingSet.id) || 0 : 0;

  return createPortal(
    <div
      className={`${backdropClass} fixed inset-0 bg-gradient-to-b from-slate-950/45 via-purple-950/30 to-slate-950/45 backdrop-blur-sm flex items-center justify-center z-[10000] p-2.5 sm:p-4`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting && !deletingSet && mergingKey === null) {
          setIsMergeView(false);
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isMergeView ? t.habits.mergeDuplicatesTitle : t.habits.manageRoutines}
        className={`${panelClass} w-full max-w-lg max-h-[90dvh] sm:max-h-[85dvh] flex flex-col bg-[#f1e9fa] border border-purple-300/80 rounded-3xl shadow-[0_24px_60px_rgba(59,7,100,0.34)] overflow-hidden`}
      >
        {/* Unified Modal Hero Header */}
        <div className="modal-hero-header bg-gradient-to-br from-[#3b0764] via-[#581c87] to-[#701a75] text-white px-4 py-3.5 sm:px-5 sm:py-4 shrink-0 relative overflow-hidden">
          <div className="absolute -right-10 -bottom-10 w-36 h-36 bg-pink-500/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {isMergeView ? (
                <button
                  type="button"
                  onClick={() => setIsMergeView(false)}
                  className="h-9 w-9 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white flex items-center justify-center transition shrink-0"
                  aria-label="Back to routines"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              ) : (
                <div className="h-9 w-9 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shrink-0">
                  <Layers className="text-amber-300" size={18} />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-xl font-black text-white leading-tight truncate">
                    {isMergeView ? t.habits.mergeDuplicatesTitle : t.habits.manageRoutines}
                  </h2>
                  {!isMergeView && (
                    <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/25 text-purple-100 text-[10px] font-bold whitespace-nowrap tabular-nums">
                      {sortedHabitSets.length}
                    </span>
                  )}
                </div>
                <p className="text-[11px] sm:text-xs text-purple-200/85 truncate">
                  {isMergeView
                    ? t.habits.mergeDuplicatesSub
                    : pick('Organize your daily habit routines', 'จัดกลุ่ม Routine ประจำวัน เช่น ช่วงเรียน ปิดเทอม')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsMergeView(false);
                onClose();
              }}
              disabled={isSubmitting || mergingKey !== null}
              className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/20 text-purple-100 hover:text-white transition flex items-center justify-center border border-white/15 shrink-0 disabled:opacity-50"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Content Area */}
        <div className="p-3.5 sm:p-5 overflow-y-auto flex-1 min-h-0 space-y-2.5">
          {isMergeView ? (
            duplicateGroups.length === 0 ? (
              <div className="py-10 px-4 bg-white rounded-2xl border border-purple-200/70 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <p className="text-sm font-bold text-slate-800">
                  {pick('All clean! No duplicate habit names.', 'เรียบร้อย! ไม่มีกิจวัตรที่ชื่อซ้ำกันแล้ว')}
                </p>
                <button
                  type="button"
                  onClick={() => setIsMergeView(false)}
                  className="mt-2 px-4 py-1.5 rounded-xl bg-purple-100 text-purple-700 text-xs font-bold hover:bg-purple-200 transition"
                >
                  {t.habits.backToRoutines}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-white border border-purple-200/80 px-3.5 py-2.5 shadow-2xs">
                  <p className="text-xs font-bold text-purple-950">
                    {pick(
                      `${duplicateGroups.length} duplicate group${duplicateGroups.length > 1 ? 's' : ''} found`,
                      `พบกิจวัตรชื่อซ้ำ ${duplicateGroups.length} กลุ่ม`
                    )}
                  </p>
                  <button
                    type="button"
                    disabled={mergingKey !== null}
                    onClick={handleMergeAll}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition disabled:opacity-50 shrink-0"
                  >
                    <GitMerge className="w-3.5 h-3.5" />
                    <span>{mergingKey === '__all__' ? t.habits.merging : t.habits.mergeAll}</span>
                  </button>
                </div>

                {duplicateGroups.map((group) => (
                  <div
                    key={group.key}
                    className="p-3.5 bg-white rounded-2xl border border-purple-200/70 shadow-2xs space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 truncate">{group.title}</h4>
                        <p className="text-[11px] font-medium text-slate-500">
                          {pick(
                            `${group.items.length} separate copies → 1 unified habit`,
                            `รวม ${group.items.length} รายการ → 1 กิจวัตรหลัก`
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={mergingKey !== null}
                        onClick={() => handleMergeOne(group)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-800 text-xs font-bold transition disabled:opacity-50 shrink-0"
                      >
                        <GitMerge className="w-3.5 h-3.5" />
                        <span>{mergingKey === group.key ? t.habits.merging : t.habits.merge}</span>
                      </button>
                    </div>

                    <div className="space-y-1.5 pt-1.5 border-t border-slate-100">
                      {group.items.map((item) => {
                        const itemSets = getHabitSetIds(item);
                        const primarySetId = itemSets[0];
                        const cfg = getHabitConfigForRoutine(item, primarySetId);
                        const setNames = itemSets
                          .map((id) => setMap.get(id)?.name)
                          .filter((n): n is string => Boolean(n));
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-xl bg-slate-50 text-slate-700"
                          >
                            <span className="font-semibold truncate">
                              {setNames.length > 0 ? setNames.join(', ') : pick('Unassigned', 'ไม่ระบุ')} ·{' '}
                              {cfg.startTime}–{cfg.endTime}
                            </span>
                            <span className="text-purple-700 font-bold shrink-0">
                              {item.completedDates?.length || 0} {t.common.done}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <>
              {/* Subtle Duplicate Merge Callout (Only shown when duplicates exist) */}
              {onMergeDuplicateGroup && duplicateGroups.length > 0 && (
                <div className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-amber-50/95 border border-amber-200/90 shadow-2xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                      <GitMerge className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-amber-950 truncate">
                        {pick(
                          `${duplicateGroups.length} duplicate habit name${duplicateGroups.length > 1 ? 's' : ''} found`,
                          `พบกิจวัตรชื่อซ้ำ ${duplicateGroups.length} รายการ`
                        )}
                      </p>
                      <p className="text-[11px] text-amber-800/85 truncate">
                        {pick('Merge to unify streaks & heatmaps', 'รวมเพื่อให้ Streak และ Heatmap ต่อเนื่องกัน')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-sound="switch"
                    onClick={() => setIsMergeView(true)}
                    className="px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shadow-2xs shrink-0"
                  >
                    {t.habits.merge}
                  </button>
                </div>
              )}

              {/* List of Habit Sets */}
              <div className="space-y-2.5">
                {sortedHabitSets.map((set, index) => {
                  const isActive = set.id === activeSetId;
                  const isEditing = set.id === editingSetId;
                  const habitCount = habitCountBySet.get(set.id) || 0;
                  const setColor = set.color || '#C084FC';

                  return (
                    <div
                      key={set.id}
                      className={`rounded-2xl border bg-white shadow-2xs transition ${
                        isEditing
                          ? 'border-purple-400 ring-2 ring-purple-300/40'
                          : isActive
                          ? 'border-purple-300/95 ring-1 ring-purple-200/70'
                          : 'border-purple-200/70 hover:border-purple-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 p-3 sm:p-3.5">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {onReorderSets && sortedHabitSets.length > 1 && (
                            <div className="flex flex-col gap-0.5 shrink-0">
                              <button
                                type="button"
                                data-sound="switch"
                                disabled={isSubmitting || index === 0}
                                onClick={() => handleMoveSet(index, -1)}
                                title={pick('Move up', 'เลื่อนขึ้น')}
                                aria-label={pick('Move up', 'เลื่อนขึ้น')}
                                className="h-5 w-6 rounded-md text-slate-400 hover:text-purple-700 hover:bg-purple-100/80 disabled:opacity-25 disabled:hover:bg-transparent flex items-center justify-center transition"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                data-sound="switch"
                                disabled={isSubmitting || index === sortedHabitSets.length - 1}
                                onClick={() => handleMoveSet(index, 1)}
                                title={pick('Move down', 'เลื่อนลง')}
                                aria-label={pick('Move down', 'เลื่อนลง')}
                                className="h-5 w-6 rounded-md text-slate-400 hover:text-purple-700 hover:bg-purple-100/80 disabled:opacity-25 disabled:hover:bg-transparent flex items-center justify-center transition"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                          <span
                            className="w-4 h-4 rounded-full shrink-0 ring-2 ring-white shadow-xs"
                            style={{ backgroundColor: setColor }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-bold text-sm text-slate-900 truncate">
                                {set.name}
                              </span>
                              {isActive && (
                                <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-purple-600 text-white shrink-0">
                                  {t.common.active}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                              {habitCount === 0
                                ? pick('No habits yet', 'ยังไม่มีกิจวัตร')
                                : pick(
                                    `${habitCount} habit${habitCount > 1 ? 's' : ''}`,
                                    `${habitCount} กิจวัตร`
                                  )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {!isActive && !isEditing && (
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={() => onSelectActiveSet(set.id)}
                              className="px-2.5 py-1.5 text-xs font-bold rounded-xl bg-purple-100 text-purple-700 hover:bg-purple-200 transition disabled:opacity-50"
                            >
                              {t.common.activate}
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => {
                              if (isEditing) {
                                setEditingSetId(null);
                              } else {
                                setIsCreating(false);
                                setEditingSetId(set.id);
                                setEditName(set.name);
                                setEditColor(setColor);
                              }
                            }}
                            className={`h-8 w-8 rounded-xl flex items-center justify-center transition ${
                              isEditing
                                ? 'bg-purple-100 text-purple-700'
                                : 'text-slate-400 hover:text-purple-700 hover:bg-purple-50'
                            }`}
                            title={pick('Rename/Recolor routine', 'แก้ไขชื่อหรือสี')}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          {habitSets.length > 1 && (
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={() => setDeletingSet(set)}
                              className="h-8 w-8 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition disabled:opacity-40"
                              title={pick('Delete routine', 'ลบ Routine')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Smooth Inline Editor */}
                      <SmoothCollapse isOpen={isEditing} unmountOnExit durationMs={220}>
                        <div className="px-3.5 pb-3.5 pt-2.5 border-t border-purple-100 space-y-3">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && editName.trim()) {
                                e.preventDefault();
                                handleSaveEdit(set.id);
                              }
                            }}
                            placeholder={pick('Routine name...', 'ชื่อ Routine...')}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-purple-200 bg-slate-50/80 text-slate-900 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/25 focus:outline-none transition"
                            autoFocus
                          />

                          <div className="space-y-1.5">
                            <span className="block text-[11px] font-bold text-slate-500">
                              {pick('Color', 'สีประจำ Routine')}
                            </span>
                            {renderColorPicker(editColor, setEditColor, isCustomEditColor)}
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-0.5">
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={() => setEditingSetId(null)}
                              className="px-3 py-1.5 text-xs font-bold rounded-xl text-slate-600 hover:bg-slate-100 transition"
                            >
                              {t.common.cancel}
                            </button>
                            <button
                              type="button"
                              disabled={isSubmitting || !editName.trim()}
                              onClick={() => handleSaveEdit(set.id)}
                              className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 text-white shadow-xs transition disabled:opacity-50"
                            >
                              {t.common.save}
                            </button>
                          </div>
                        </div>
                      </SmoothCollapse>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Sticky Creation Footer with SmoothCollapse */}
        {!isMergeView && (
          <div className="p-3.5 sm:p-4 border-t border-purple-200/75 bg-white shrink-0">
            {!isCreating && (
              <button
                type="button"
                data-sound="switch"
                onClick={() => {
                  setEditingSetId(null);
                  setIsCreating(true);
                }}
                className="w-full py-2.5 border-2 border-dashed border-purple-300/90 hover:border-purple-500 rounded-2xl text-purple-700 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-purple-50/70 transition"
              >
                <Plus className="w-4 h-4 stroke-[2.5] shrink-0" />
                <span>{pick('Create New Routine', 'สร้าง Routine ใหม่')}</span>
              </button>
            )}

            <SmoothCollapse isOpen={isCreating} unmountOnExit durationMs={220}>
              <form onSubmit={handleCreate} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold text-purple-900 uppercase tracking-wider">
                    {pick('Create New Routine', 'สร้าง Routine ใหม่')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreating(false);
                      setCopyFromSetId('');
                    }}
                    className="text-xs font-semibold text-slate-400 hover:text-slate-600"
                  >
                    {t.common.cancel}
                  </button>
                </div>

                <input
                  type="text"
                  value={newSetName}
                  onChange={(e) => setNewSetName(e.target.value)}
                  placeholder={pick('e.g. Vacation, Semester', 'เช่น ปิดเทอม, เทอม 2569/1')}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-purple-200 bg-slate-50/80 text-slate-900 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/25 focus:outline-none transition"
                  autoFocus
                />

                {sortedHabitSets.length > 0 && habits.length > 0 && (
                  <div className="space-y-1">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-purple-900">
                      <Copy className="w-3.5 h-3.5 text-purple-600" />
                      <span>
                        {t.habits.bringHabitsFrom} ({t.common.optional})
                      </span>
                    </label>
                    <CustomSelect
                      value={copyFromSetId}
                      onChange={setCopyFromSetId}
                      disabled={isSubmitting}
                      sheetTitle={t.habits.bringHabitsFrom}
                      placeholder={t.habits.startEmpty}
                      options={[
                        { value: '', label: t.habits.startEmpty },
                        ...sortedHabitSets
                          .filter((s) => (habitCountBySet.get(s.id) || 0) > 0)
                          .map<CustomSelectOption>((s) => {
                            const count = habitCountBySet.get(s.id) || 0;
                            return {
                              value: s.id,
                              label: s.name,
                              color: s.color || '#C084FC',
                              subtitle: pick(
                                `${count} habit${count > 1 ? 's' : ''}`,
                                `${count} กิจวัตร`
                              ),
                            };
                          }),
                      ]}
                    />
                    {copyFromSetId && (
                      <p className="text-[10.5px] text-purple-700 font-medium">
                        {pick(
                          'Links existing habits with independent schedules — keeps streaks continuous.',
                          'เชื่อมกิจวัตรเดิมโดยตั้งเวลาแยกอิสระได้ — Streak และ Heatmap ต่อเนื่องตลอด'
                        )}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold text-slate-500">
                    {pick('Color', 'สีประจำ Routine')}
                  </span>
                  {renderColorPicker(newSetColor, setNewSetColor, isCustomCreateColor)}
                </div>

                <div className="flex items-center justify-end gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      setIsCreating(false);
                      setCopyFromSetId('');
                    }}
                    className="px-3.5 py-2 text-xs font-bold rounded-xl text-slate-600 hover:bg-slate-100 transition"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !newSetName.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 text-white shadow-sm hover:brightness-105 disabled:opacity-50 transition"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>{pick('Create Routine', 'สร้าง Routine')}</span>
                  </button>
                </div>
              </form>
            </SmoothCollapse>
          </div>
        )}
      </div>

      {/* Delete Routine Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deletingSet)}
        title={pick('Delete Routine?', 'ลบ Routine นี้ไหม?')}
        description={
          deletingSet ? (
            <>
              {pick(
                `"${deletingSet.name}"${deletingSetHabitCount > 0 ? ` (${deletingSetHabitCount} linked habit${deletingSetHabitCount > 1 ? 's' : ''})` : ''} will be removed. Habits only in this routine will be deleted.`,
                `"${deletingSet.name}"${deletingSetHabitCount > 0 ? ` (${deletingSetHabitCount} กิจวัตร)` : ''} จะถูกลบออก กิจวัตรที่ใช้เฉพาะใน Routine นี้จะถูกลบไปด้วย`
              )}
            </>
          ) : (
            ''
          )
        }
        confirmLabel={pick('Delete Routine', 'ลบ Routine')}
        loadingLabel={t.common.deleting}
        isLoading={isSubmitting}
        tone="danger"
        zIndexClass="z-[10010]"
        icon={<Trash2 className="h-6 w-6 text-rose-600" />}
        onCancel={() => setDeletingSet(null)}
        onConfirm={async () => {
          if (!deletingSet) return;
          try {
            setIsSubmitting(true);
            await onDeleteSet(deletingSet.id);
            setDeletingSet(null);
          } finally {
            setIsSubmitting(false);
          }
        }}
      />
    </div>,
    document.body
  );
});
