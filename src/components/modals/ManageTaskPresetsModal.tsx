import React, { useState, memo } from 'react';
import { createPortal } from 'react-dom';
import { Edit2, Layers, Plus, Trash2, X } from 'lucide-react';
import { TaskPreset } from '@/types';
import { useLanguage } from '@/context/LanguageContext';
import { useModalTransition } from '@/hooks/useModalTransition';

interface ManageTaskPresetsModalProps {
  isOpen: boolean;
  presets: TaskPreset[];
  activePresetId: string;
  onClose: () => void;
  onActivate: (presetId: string) => Promise<void>;
  onCreate: (name: string, color: string) => Promise<void>;
  onUpdate: (presetId: string, updates: Partial<Pick<TaskPreset, 'name' | 'color'>>) => Promise<void>;
  onDelete: (presetId: string) => Promise<void>;
}

export const ManageTaskPresetsModal = memo(function ManageTaskPresetsModal({
  isOpen, presets, activePresetId, onClose, onActivate, onCreate, onUpdate, onDelete,
}: ManageTaskPresetsModalProps) {
  const { t, pick } = useLanguage();
  const [name, setName] = useState('');
  const [color, setColor] = useState('#C084FC');
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingPreset, setDeletingPreset] = useState<TaskPreset | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#C084FC');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const colors = ['#FCA5A5', '#FCD34D', '#86EFAC', '#67E8F9', '#93C5FD', '#C4B5FD', '#F0ABFC', '#FDBA74'];

  const sortedPresets = React.useMemo(() => {
    return [...presets].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [presets]);

  const { shouldRender, backdropClass, panelClass } = useModalTransition(isOpen);
  if (!shouldRender) return null;

  const createPreset = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    try {
      setIsSubmitting(true);
      await onCreate(name.trim(), color);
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
      await onUpdate(presetId, { name: editName.trim(), color: editColor });
      setEditingId(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      className={`${backdropClass} fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/40 p-3 sm:p-4 backdrop-blur-sm`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting && !deletingPreset) onClose();
      }}
    >
      <div className={`${panelClass} w-full max-w-md bg-white rounded-2xl shadow-2xl border border-purple-100 overflow-hidden flex flex-col max-h-[85vh]`}>
        {/* Pinned Header */}
        <div className="flex items-center justify-between border-b border-gray-100 bg-gradient-to-r from-purple-50 to-white px-5 py-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-600 text-white"><Layers className="h-5 w-5" /></div>
            <div>
              <h2 className="font-bold text-gray-900">{t.tasks.managePeriods}</h2>
              <p className="text-xs text-gray-500">{pick('Group tasks by period, semester, or term', 'แบ่งกลุ่มงานตามช่วงเวลา เทอม หรือโปรเจกต์')}</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close periods" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X className="h-5 w-5" /></button>
        </div>

        {/* Scrollable List Body */}
        <div className="space-y-3 p-4 sm:p-5 overflow-y-auto flex-1 min-h-0">
          {sortedPresets.map((preset) => {
            const active = preset.id === activePresetId;
            const isEditing = preset.id === editingId;
            if (isEditing) return <div key={preset.id} className="space-y-3 rounded-xl border-2 border-purple-400 bg-white p-3">
              <input value={editName} onChange={(event) => setEditName(event.target.value)} className="w-full rounded-lg border border-purple-200 px-3 py-2 text-sm outline-none focus:border-purple-500" autoFocus />
              <div className="flex flex-wrap gap-1.5">{colors.map((value) => <button key={value} type="button" onClick={() => setEditColor(value)} aria-label={`Select ${value}`} className={`h-6 w-6 rounded-full border-2 ${editColor === value ? 'scale-110 border-purple-600' : 'border-transparent'}`} style={{ backgroundColor: value }} />)}</div>
              <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingId(null)} className="rounded-lg px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-100">{t.common.cancel}</button><button type="button" disabled={isSubmitting || !editName.trim()} onClick={() => savePreset(preset.id)} className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{t.common.save}</button></div>
            </div>;
            return <div key={preset.id} className={`flex items-center justify-between rounded-xl border p-3 ${active ? 'border-purple-300 bg-purple-50' : 'border-gray-200'}`}>
              <div className="flex min-w-0 items-center gap-2"><span className="h-3 w-3 flex-shrink-0 rounded-full" style={{ backgroundColor: preset.color || '#C084FC' }} /><p className="truncate text-sm font-semibold text-gray-900">{preset.name}</p></div>
              <div className="flex items-center gap-1">
                {!active && <button disabled={isSubmitting} onClick={() => onActivate(preset.id)} className="rounded-lg bg-purple-100 px-2.5 py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-200">{pick('Open', 'เปิด')}</button>}
                <button disabled={isSubmitting} onClick={() => { setEditingId(preset.id); setEditName(preset.name); setEditColor(preset.color || '#C084FC'); }} title={pick('Rename/Recolor period', 'แก้ไขชื่อหรือสี')} className="rounded-lg p-1.5 text-gray-400 hover:bg-purple-50 hover:text-purple-600"><Edit2 className="h-4 w-4" /></button>
                {presets.length > 1 && <button disabled={isSubmitting} onClick={() => setDeletingPreset(preset)} title={pick('Delete period', 'ลบ Period')} className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>}
              </div>
            </div>;
          })}
        </div>

        {/* Sticky Pinned Creation Footer */}
        <div className="p-4 sm:p-5 border-t border-purple-100 bg-purple-50/50 shrink-0">
          {isCreating ? (
            <form onSubmit={createPreset} className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-purple-900">{pick('Create New Period', 'สร้าง Period ใหม่')}</h3>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder={pick('e.g. 2569/1, Summer Break, Project A', 'เช่น เทอม 2569/1, ปิดเทอม, โปรเจกต์ A')} className="w-full rounded-lg border border-purple-200 bg-white px-3 py-2 text-sm outline-none focus:border-purple-500" autoFocus />
              <div className="flex flex-wrap gap-1.5">{colors.map((value) => <button key={value} type="button" onClick={() => setColor(value)} aria-label={`Select ${value}`} className={`h-6 w-6 rounded-full border-2 ${color === value ? 'scale-110 border-purple-600' : 'border-transparent'}`} style={{ backgroundColor: value }} />)}</div>
              <div className="flex justify-end gap-2"><button type="button" onClick={() => setIsCreating(false)} className="rounded-lg px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-100">{t.common.cancel}</button><button disabled={isSubmitting || !name.trim()} className="inline-flex items-center gap-1 rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50"><Plus className="h-4 w-4" />{pick('Create Period', 'สร้าง Period')}</button></div>
            </form>
          ) : <button type="button" onClick={() => setIsCreating(true)} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-purple-200 py-2.5 text-xs font-bold text-purple-600 transition hover:border-purple-400 hover:bg-purple-50/50"><Plus className="h-4 w-4" />{pick('Create New Period', 'สร้าง Period ใหม่')}</button>}
        </div>
      </div>
      {deletingPreset && <div className="fixed inset-0 z-[10010] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[2px]">
        <div className="modal-enter w-full max-w-sm space-y-4 rounded-2xl border border-rose-100 bg-white p-5 shadow-2xl">
          <div className="flex items-center gap-3"><div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600"><Trash2 className="h-5 w-5" /></div><div><h3 className="font-bold text-gray-900">{pick('Delete Period?', 'ลบ Period นี้ไหม?')}</h3><p className="text-xs text-gray-500">{pick(`"${deletingPreset.name}" and all tasks in this period will be permanently deleted.`, `"${deletingPreset.name}" และงานทั้งหมดใน Period นี้จะถูกลบถาวร`)}</p></div></div>
          <div className="flex justify-end gap-2"><button disabled={isSubmitting} onClick={() => setDeletingPreset(null)} className="rounded-xl px-3.5 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100">{t.common.cancel}</button><button disabled={isSubmitting} onClick={async () => { try { setIsSubmitting(true); await onDelete(deletingPreset.id); setDeletingPreset(null); } finally { setIsSubmitting(false); } }} className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50">{t.common.delete}</button></div>
        </div>
      </div>}
    </div>, document.body
  );
});
