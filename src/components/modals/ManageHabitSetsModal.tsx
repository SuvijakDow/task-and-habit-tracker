import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Plus, Layers, Trash2, Edit2, GitMerge, ArrowLeft, CheckCircle2, Copy } from 'lucide-react';
import { DailyHabit, HabitSet, getHabitSetIds } from '@/types';
import { PASTEL_HABIT_COLORS } from '@/services/habitService';
import { getHabitConfigForRoutine } from '@/utils/habitSchedule';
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
  onMergeDuplicateGroup?: (primary: DailyHabit, duplicates: DailyHabit[]) => Promise<void>;
}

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
  onMergeDuplicateGroup,
}) => {
  const { t, pick } = useLanguage();
  const [newSetName, setNewSetName] = useState('');
  const [newSetColor, setNewSetColor] = useState<string>(PASTEL_HABIT_COLORS[7]); // Purple default
  const [copyFromSetId, setCopyFromSetId] = useState<string>('');
  const [isCreating, setIsCreating] = useState(false);
  const [isMergeView, setIsMergeView] = useState(false);
  const [mergingKey, setMergingKey] = useState<string | null>(null);
  const [editingSetId, setEditingSetId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('');
  const [deletingSet, setDeletingSet] = useState<HabitSet | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sortedHabitSets = useMemo(() => {
    return [...habitSets].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [habitSets]);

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
        // Prefer the habit in the active set (or the one with most completions) as primary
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

  const { shouldRender, backdropClass, panelClass } = useModalTransition(isOpen);
  if (!shouldRender) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSetName.trim()) return;
    try {
      setIsSubmitting(true);
      await onCreateSet(newSetName.trim(), newSetColor, copyFromSetId || undefined);
      setNewSetName('');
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
      setIsMergeView(false);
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
      await onUpdateSet(setId, { name: editName.trim(), color: editColor });
      setEditingSetId(null);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      className={`${backdropClass} fixed inset-0 bg-slate-950/60 flex items-center justify-center z-[10000] p-3 sm:p-4`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting && !deletingSet) {
          setIsMergeView(false);
          onClose();
        }
      }}
    >
      <div className={`${panelClass} w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-purple-100 overflow-hidden flex flex-col max-h-[85vh]`}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-gray-100 bg-gradient-to-r from-purple-50 via-pink-50/50 to-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {isMergeView ? (
              <button
                type="button"
                onClick={() => setIsMergeView(false)}
                className="h-9 w-9 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-700 flex items-center justify-center transition shrink-0"
                aria-label="Back to routines"
              >
                <ArrowLeft className="w-4.5 h-4.5" />
              </button>
            ) : (
              <div className="h-10 w-10 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-md shrink-0">
                <Layers className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-gray-900 truncate">
                {isMergeView ? t.habits.mergeDuplicatesTitle : t.habits.manageRoutines}
              </h2>
              <p className="text-xs text-gray-500 font-medium truncate">
                {isMergeView
                  ? t.habits.mergeDuplicatesSub
                  : pick('Organize your daily habit routines', 'จัดกลุ่ม Routine ประจำวัน เช่น ช่วงเรียน ปิดเทอม')}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              setIsMergeView(false);
              onClose();
            }}
            className="h-9 w-9 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition flex items-center justify-center shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Area */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 min-h-0 space-y-3 bg-slate-50/50">
          {isMergeView ? (
            duplicateGroups.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <p className="text-sm font-bold text-slate-800">{pick('All clean! No duplicate habit names.', 'เรียบร้อย! ไม่มีกิจวัตรที่ชื่อซ้ำกันแล้ว')}</p>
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
                <div className="flex items-center justify-between gap-2 rounded-xl bg-purple-50/90 border border-purple-200/80 px-3.5 py-2.5">
                  <p className="text-xs font-semibold text-purple-950">
                    {pick(
                      `${duplicateGroups.length} duplicate group${duplicateGroups.length > 1 ? 's' : ''} found`,
                      `พบกิจวัตรชื่อซ้ำ ${duplicateGroups.length} กลุ่ม`
                    )}
                  </p>
                  <button
                    type="button"
                    disabled={mergingKey !== null}
                    onClick={handleMergeAll}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition disabled:opacity-50 shrink-0"
                  >
                    <GitMerge className="w-3.5 h-3.5" />
                    <span>{mergingKey === '__all__' ? t.habits.merging : t.habits.mergeAll}</span>
                  </button>
                </div>

                {duplicateGroups.map((group) => (
                  <div
                    key={group.key}
                    className="p-3.5 bg-white rounded-xl border border-purple-100 shadow-2xs space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 truncate">{group.title}</h4>
                        <p className="text-[11px] font-medium text-slate-500">
                          {pick(`${group.items.length} separate copies → 1 unified habit`, `รวม ${group.items.length} รายการ → 1 กิจวัตรหลัก`)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={mergingKey !== null}
                        onClick={() => handleMergeOne(group)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-800 text-xs font-bold transition disabled:opacity-50 shrink-0"
                      >
                        <GitMerge className="w-3.5 h-3.5" />
                        <span>{mergingKey === group.key ? t.habits.merging : t.habits.merge}</span>
                      </button>
                    </div>

                    <div className="space-y-1.5 pt-1 border-t border-slate-100">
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
                            className="flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-50 text-slate-700"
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
              {/* Subtle Duplicate Merge Callout (Only shown when duplicates actually exist) */}
              {onMergeDuplicateGroup && duplicateGroups.length > 0 && (
                <div className="flex items-center justify-between gap-2.5 p-3 rounded-xl bg-amber-50/90 border border-amber-200/90">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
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
                    className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shadow-2xs shrink-0"
                  >
                    {t.habits.merge}
                  </button>
                </div>
              )}

              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">
                {pick('Your Routines', 'Routine ของคุณ')}
              </label>

          {/* List of Habit Sets */}
          <div className="space-y-2.5">
            {sortedHabitSets.map((set) => {
              const isActive = set.id === activeSetId;
              const isEditing = set.id === editingSetId;

              if (isEditing) {
                return (
                  <div
                    key={set.id}
                    className="p-3 bg-white border-2 border-purple-400 rounded-xl space-y-3 shadow-sm"
                  >
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm rounded-lg border border-purple-200 focus:border-purple-500 focus:outline-none"
                      autoFocus
                    />
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-gray-500 font-medium mr-1">{pick('Color:', 'สี:')}</span>
                      {PASTEL_HABIT_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setEditColor(c)}
                          className={`w-6 h-6 rounded-full border ${
                            editColor === c ? 'border-purple-600 scale-110 shadow-xs' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingSetId(null)}
                        className="px-3 py-1 text-xs rounded-lg text-gray-600 hover:bg-gray-100"
                      >
                        {t.common.cancel}
                      </button>
                      <button
                        type="button"
                        disabled={isSubmitting || !editName.trim()}
                        onClick={() => handleSaveEdit(set.id)}
                        className="px-3 py-1 text-xs font-semibold rounded-lg bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50"
                      >
                        {t.common.save}
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={set.id}
                  className={`flex items-center justify-between p-3 rounded-xl border transition ${
                    isActive
                      ? 'bg-purple-50/80 border-purple-300 shadow-2xs'
                      : 'bg-white border-gray-200/90 hover:border-purple-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: set.color || '#C084FC' }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-gray-900 truncate">
                          {set.name}
                        </span>
                        {isActive && (
                          <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-purple-600 text-white shadow-2xs">
                            {t.common.active}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {!isActive && (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => onSelectActiveSet(set.id)}
                        className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-purple-100 text-purple-700 hover:bg-purple-200 transition"
                      >
                        {t.common.activate}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingSetId(set.id);
                        setEditName(set.name);
                        setEditColor(set.color || '#C084FC');
                      }}
                      className="p-1.5 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition"
                      title="Rename/Recolor preset"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    {habitSets.length > 1 && (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => setDeletingSet(set)}
                        className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        title="Delete preset"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
            </>
          )}
        </div>

        {/* Sticky Pinned Creation Footer */}
        {!isMergeView && (
        <div className="p-4 sm:p-5 border-t border-purple-100 bg-purple-50/50 shrink-0">
          {isCreating ? (
            <form onSubmit={handleCreate} className="space-y-3">
              <h3 className="text-xs font-bold text-purple-900 uppercase tracking-wider">{pick('Create New Routine', 'สร้าง Routine ใหม่')}</h3>
              <input
                type="text"
                value={newSetName}
                onChange={(e) => setNewSetName(e.target.value)}
                placeholder={pick('e.g. Vacation, Semester', 'เช่น ปิดเทอม, เทอม 2569/1')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-purple-200 focus:border-purple-500 focus:outline-none bg-white"
                autoFocus
              />
              {sortedHabitSets.length > 0 && habits.length > 0 && (
                <div className="space-y-1">
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold text-purple-900">
                    <Copy className="w-3.5 h-3.5 text-purple-600" />
                    <span>{t.habits.bringHabitsFrom} ({t.common.optional})</span>
                  </label>
                  <select
                    value={copyFromSetId}
                    onChange={(e) => setCopyFromSetId(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-purple-200 bg-white text-slate-700 focus:border-purple-500 focus:outline-none"
                  >
                    <option value="">{t.habits.startEmpty}</option>
                    {sortedHabitSets.map((s) => {
                      const count = habitCountBySet.get(s.id) || 0;
                      if (count === 0) return null;
                      return (
                        <option key={s.id} value={s.id}>
                          {s.name} ({pick(`${count} habit${count > 1 ? 's' : ''}`, `${count} กิจวัตร`)})
                        </option>
                      );
                    })}
                  </select>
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
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs text-gray-500 font-medium mr-1">{pick('Color:', 'สี:')}</span>
                {PASTEL_HABIT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewSetColor(c)}
                    className={`w-6 h-6 rounded-full border ${
                      newSetColor === c ? 'border-purple-600 scale-110 shadow-xs' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreating(false);
                    setCopyFromSetId('');
                  }}
                  className="px-3 py-1.5 text-xs rounded-lg text-gray-600 hover:bg-gray-200/60"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !newSetName.trim()}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-50 transition shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>{pick('Create Routine', 'สร้าง Routine')}</span>
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsCreating(true)}
              className="w-full py-2.5 border-2 border-dashed border-purple-200 hover:border-purple-400 rounded-xl text-purple-600 font-bold text-xs flex items-center justify-center gap-2 hover:bg-purple-50/50 transition truncate"
            >
              <Plus className="w-4 h-4 flex-shrink-0" />
              <span className="truncate">{pick('Create New Routine', 'สร้าง Routine ใหม่')}</span>
            </button>
          )}
        </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deletingSet && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center z-[10010] p-4">
          <div className="modal-enter max-w-sm w-full bg-white rounded-2xl p-5 shadow-2xl border border-rose-100 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-base">{pick('Delete Routine?', 'ลบ Routine นี้ไหม?')}</h3>
                <p className="text-xs text-gray-500">
                  {pick(
                    `"${deletingSet.name}" will be removed. Habits only in this routine will be deleted.`,
                    `"${deletingSet.name}" จะถูกลบออก กิจวัตรที่ใช้เฉพาะใน Routine นี้จะถูกลบไปด้วย`
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setDeletingSet(null)}
                className="px-3.5 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={async () => {
                  try {
                    setIsSubmitting(true);
                    await onDeleteSet(deletingSet.id);
                    setDeletingSet(null);
                  } finally {
                    setIsSubmitting(false);
                  }
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {isSubmitting ? t.common.deleting : pick('Delete Routine', 'ลบ Routine')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
});
