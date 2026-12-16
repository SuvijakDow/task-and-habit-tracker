import React, { useEffect, useMemo, useState, memo } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp, Check, Layers, Pencil, Pipette, Plus, Trash2, X } from 'lucide-react';
import { Task, TaskPreset, sortByCreationAndOrder } from '@/types';
import { PRESET_SWATCH_COLORS } from '@/constants/colors';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { useLanguage } from '@/context/LanguageContext';
import { useModalTransition } from '@/hooks/useModalTransition';

interface ManageTaskPresetsModalProps {
  isOpen: boolean;
  presets: TaskPreset[];
  tasks?: Task[];
  activePresetId: string;
  onClose: () => void;
  onActivate: (presetId: string) => Promise<void>;
  onCreate: (name: string, color: string) => Promise<void>;
  onUpdate: (presetId: string, updates: Partial<Pick<TaskPreset, 'name' | 'color'>>) => Promise<void>;
  onDelete: (presetId: string) => Promise<void>;
  onReorder?: (orderedIds: string[]) => Promise<void>;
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

export const ManageTaskPresetsModal = memo(function ManageTaskPresetsModal({
  isOpen,
  presets,
  tasks = [],
  activePresetId,
  onClose,
  onActivate,
  onCreate,
  onUpdate,
  onDelete,
  onReorder,
}: ManageTaskPresetsModalProps) {
  const { t, pick } = useLanguage();
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>('#C084FC');
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingPreset, setDeletingPreset] = useState<TaskPreset | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState<string>('#C084FC');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sortedPresets = useMemo(() => sortByCreationAndOrder(presets), [presets]);

  const handleMovePreset = async (index: number, direction: -1 | 1) => {
    if (!onReorder) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sortedPresets.length) return;
    const nextIds = sortedPresets.map((p) => p.id);
    const temp = nextIds[index];
    nextIds[index] = nextIds[targetIndex];
    nextIds[targetIndex] = temp;
    await onReorder(nextIds);
  };

  const taskStatsByPreset = useMemo(() => {
    const stats = new Map<string, { total: number; pending: number }>();
    const defaultPresetId = presets[0]?.id;
    tasks.forEach((task) => {
      const targetId = task.setId || defaultPresetId;
      if (!targetId) return;
      const entry = stats.get(targetId) || { total: 0, pending: 0 };
      entry.total += 1;
      if (!task.isCompleted) entry.pending += 1;
      stats.set(targetId, entry);
    });
    return stats;
  }, [tasks, presets]);

  // Reset transient UI state when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setEditingId(null);
    setIsCreating(false);
    setDeletingPreset(null);
    setName('');
    setColor('#C084FC');
  }, [isOpen]);

  // Close cleanly on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || isSubmitting) return;
      if (deletingPreset) {
        setDeletingPreset(null);
      } else if (editingId) {
        setEditingId(null);
      } else if (isCreating) {
        setIsCreating(false);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, deletingPreset, editingId, isCreating, onClose]);

  const { shouldRender, backdropClass, panelClass } = useModalTransition(isOpen);
  if (!shouldRender) return null;

  const isCustomCreateColor = !PRESET_SWATCH_COLORS.some(
    (c) => c.toUpperCase() === color.toUpperCase()
  );
  const isCustomEditColor = !PRESET_SWATCH_COLORS.some(
    (c) => c.toUpperCase() === editColor.toUpperCase()
  );

  const createPreset = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    try {
      setIsSubmitting(true);
      await onCreate(name.trim(), color.toUpperCase());
      setName('');
      setColor('#C084FC');
      setIsCreating(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const savePreset = async (presetId: string) => {
    if (!editName.trim()) return;
    try {
      setIsSubmitting(true);
      await onUpdate(presetId, { name: editName.trim(), color: editColor.toUpperCase() });
      setEditingId(null);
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

  const deletingStats = deletingPreset ? taskStatsByPreset.get(deletingPreset.id) : undefined;

  return createPortal(
    <div
      className={`${backdropClass} fixed inset-0 z-[10000] flex items-center justify-center bg-gradient-to-b from-slate-950/45 via-purple-950/30 to-slate-950/45 p-2.5 sm:p-4 backdrop-blur-sm`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting && !deletingPreset) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.tasks.managePeriods}
        className={`${panelClass} w-full max-w-lg max-h-[90dvh] sm:max-h-[85dvh] flex flex-col bg-[#f1e9fa] border border-purple-300/80 rounded-3xl shadow-[0_24px_60px_rgba(59,7,100,0.34)] overflow-hidden`}
      >
        {/* Unified Modal Hero Header */}
        <div className="modal-hero-header bg-gradient-to-br from-[#3b0764] via-[#581c87] to-[#701a75] text-white px-4 py-3.5 sm:px-5 sm:py-4 shrink-0 relative overflow-hidden">
          <div className="absolute -right-10 -bottom-10 w-36 h-36 bg-pink-500/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shrink-0">
                <Layers className="text-amber-300" size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-xl font-black text-white leading-tight truncate">
                    {t.tasks.managePeriods}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/25 text-purple-100 text-[10px] font-bold whitespace-nowrap tabular-nums">
                    {sortedPresets.length}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-purple-200/85 truncate">
                  {pick('Group tasks by period, semester, or term', 'แบ่งกลุ่มงานตามช่วงเวลา เทอม หรือโปรเจกต์')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              aria-label="Close periods"
              className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/20 text-purple-100 hover:text-white transition flex items-center justify-center border border-white/15 shrink-0 disabled:opacity-50"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable List Body */}
        <div className="space-y-2.5 p-3.5 sm:p-5 overflow-y-auto flex-1 min-h-0">
          {sortedPresets.map((preset, index) => {
            const active = preset.id === activePresetId;
            const isEditing = preset.id === editingId;
            const stats = taskStatsByPreset.get(preset.id) || { total: 0, pending: 0 };
            const presetColor = preset.color || '#C084FC';

            return (
              <div
                key={preset.id}
                className={`rounded-2xl border bg-white shadow-2xs transition ${
                  isEditing
                    ? 'border-purple-400 ring-2 ring-purple-300/40'
                    : active
                    ? 'border-purple-300/95 ring-1 ring-purple-200/70'
                    : 'border-purple-200/70 hover:border-purple-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 p-3 sm:p-3.5">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {onReorder && sortedPresets.length > 1 && (
                      <div className="flex flex-col gap-0.5 shrink-0">
                        <button
                          type="button"
                          data-sound="switch"
                          disabled={isSubmitting || index === 0}
                          onClick={() => handleMovePreset(index, -1)}
                          title={pick('Move up', 'เลื่อนขึ้น')}
                          aria-label={pick('Move up', 'เลื่อนขึ้น')}
                          className="h-5 w-6 rounded-md text-slate-400 hover:text-purple-700 hover:bg-purple-100/80 disabled:opacity-25 disabled:hover:bg-transparent flex items-center justify-center transition"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          data-sound="switch"
                          disabled={isSubmitting || index === sortedPresets.length - 1}
                          onClick={() => handleMovePreset(index, 1)}
                          title={pick('Move down', 'เลื่อนลง')}
                          aria-label={pick('Move down', 'เลื่อนลง')}
                          className="h-5 w-6 rounded-md text-slate-400 hover:text-purple-700 hover:bg-purple-100/80 disabled:opacity-25 disabled:hover:bg-transparent flex items-center justify-center transition"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                    <span
                      className="h-4 w-4 rounded-full shrink-0 ring-2 ring-white shadow-xs"
                      style={{ backgroundColor: presetColor }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{preset.name}</p>
                        {active && (
                          <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-purple-600 text-white shrink-0">
                            {t.common.active}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                        {stats.total === 0
                          ? pick('No tasks yet', 'ยังไม่มีงาน')
                          : stats.pending > 0
                          ? pick(
                              `${stats.total} task${stats.total > 1 ? 's' : ''} · ${stats.pending} pending`,
                              `${stats.total} งาน · ค้าง ${stats.pending}`
                            )
                          : pick(
                              `${stats.total} task${stats.total > 1 ? 's' : ''} · All done`,
                              `${stats.total} งาน · เสร็จครบแล้ว`
                            )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!active && !isEditing && (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => onActivate(preset.id)}
                        className="rounded-xl bg-purple-100 px-2.5 py-1.5 text-xs font-bold text-purple-700 hover:bg-purple-200 transition disabled:opacity-50"
                      >
                        {pick('Open', 'เปิด')}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        if (isEditing) {
                          setEditingId(null);
                        } else {
                          setIsCreating(false);
                          setEditingId(preset.id);
                          setEditName(preset.name);
                          setEditColor(presetColor);
                        }
                      }}
                      title={pick('Rename/Recolor period', 'แก้ไขชื่อหรือสี')}
                      className={`h-8 w-8 rounded-xl flex items-center justify-center transition ${
                        isEditing
                          ? 'bg-purple-100 text-purple-700'
                          : 'text-slate-400 hover:bg-purple-50 hover:text-purple-700'
                      }`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {presets.length > 1 && (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => setDeletingPreset(preset)}
                        title={pick('Delete period', 'ลบ Period')}
                        className="h-8 w-8 rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center transition disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Smooth Inline Editor */}
                <SmoothCollapse isOpen={isEditing} unmountOnExit durationMs={220}>
                  <div className="px-3.5 pb-3.5 pt-2.5 border-t border-purple-100 space-y-3">
                    <input
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && editName.trim()) {
                          e.preventDefault();
                          savePreset(preset.id);
                        }
                      }}
                      placeholder={pick('Period name...', 'ชื่อ Period...')}
                      className="w-full rounded-xl border border-purple-200 bg-slate-50/80 px-3 py-2 text-sm text-slate-900 outline-none focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/25 transition"
                      autoFocus
                    />

                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-bold text-slate-500">
                        {pick('Color', 'สีประจำ Period')}
                      </span>
                      {renderColorPicker(editColor, setEditColor, isCustomEditColor)}
                    </div>

                    <div className="flex justify-end gap-2 pt-0.5">
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => setEditingId(null)}
                        className="rounded-xl px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                      >
                        {t.common.cancel}
                      </button>
                      <button
                        type="button"
                        disabled={isSubmitting || !editName.trim()}
                        onClick={() => savePreset(preset.id)}
                        className="rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition disabled:opacity-50"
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

        {/* Sticky Creation Footer with SmoothCollapse */}
        <div className="p-3.5 sm:p-4 border-t border-purple-200/75 bg-white shrink-0">
          {!isCreating && (
            <button
              type="button"
              data-sound="switch"
              onClick={() => {
                setEditingId(null);
                setIsCreating(true);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-purple-300/90 py-2.5 text-xs sm:text-sm font-bold text-purple-700 transition hover:border-purple-500 hover:bg-purple-50/70"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>{pick('Create New Period', 'สร้าง Period ใหม่')}</span>
            </button>
          )}

          <SmoothCollapse isOpen={isCreating} unmountOnExit durationMs={220}>
            <form onSubmit={createPreset} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-purple-900">
                  {pick('Create New Period', 'สร้าง Period ใหม่')}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="text-xs font-semibold text-slate-400 hover:text-slate-600"
                >
                  {t.common.cancel}
                </button>
              </div>

              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={pick(
                  'e.g. 2569/1, Summer Break, Project A',
                  'เช่น เทอม 2569/1, ปิดเทอม, โปรเจกต์ A'
                )}
                className="w-full rounded-xl border border-purple-200 bg-slate-50/80 px-3 py-2 text-sm text-slate-900 outline-none focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-400/25 transition"
                autoFocus
              />

              <div className="space-y-1.5">
                <span className="block text-[11px] font-bold text-slate-500">
                  {pick('Color', 'สีประจำ Period')}
                </span>
                {renderColorPicker(color, setColor, isCustomCreateColor)}
              </div>

              <div className="flex justify-end gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsCreating(false)}
                  className="rounded-xl px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !name.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105 transition disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                  <span>{pick('Create Period', 'สร้าง Period')}</span>
                </button>
              </div>
            </form>
          </SmoothCollapse>
        </div>
      </div>

      {/* Delete Period Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deletingPreset)}
        title={pick('Delete Period?', 'ลบ Period นี้ไหม?')}
        description={
          deletingPreset ? (
            <>
              {pick(
                `"${deletingPreset.name}"${deletingStats && deletingStats.total > 0 ? ` and all ${deletingStats.total} task(s)` : ' and all tasks'} in this period will be permanently deleted.`,
                `"${deletingPreset.name}"${deletingStats && deletingStats.total > 0 ? ` และงานทั้งหมด ${deletingStats.total} ชิ้น` : ' และงานทั้งหมด'}ใน Period นี้จะถูกลบถาวร`
              )}
            </>
          ) : (
            ''
          )
        }
        confirmLabel={t.common.delete}
        loadingLabel={t.common.deleting}
        isLoading={isSubmitting}
        tone="danger"
        zIndexClass="z-[10010]"
        icon={<Trash2 className="h-6 w-6 text-rose-600" />}
        onCancel={() => setDeletingPreset(null)}
        onConfirm={async () => {
          if (!deletingPreset) return;
          try {
            setIsSubmitting(true);
            await onDelete(deletingPreset.id);
            setDeletingPreset(null);
          } finally {
            setIsSubmitting(false);
          }
        }}
      />
    </div>,
    document.body
  );
});
