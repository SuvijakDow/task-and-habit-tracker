import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Pencil, Plus, X } from 'lucide-react';
import { TaskLinkChip, sanitizeTaskLinkChip } from '@/types';
import {
  CHIP_ICON_OPTIONS,
  TaskSmartChip,
  autoDetectLinkChip,
  renderChipIcon,
} from '@/components/tasks/TaskSmartChip';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { useLanguage } from '@/context/LanguageContext';

export interface LinkChipDraft {
  url: string;
  label: string;
  icon: string;
}

export const EMPTY_LINK_DRAFT: LinkChipDraft = {
  url: '',
  label: '',
  icon: 'link',
};

/**
 * Commit any typed draft URL into the chips array right before form submission
 * so users never lose a link if they press Save without clicking "+ Add".
 */
export const mergeDraftIntoLinkChips = (
  chips: TaskLinkChip[],
  draft: LinkChipDraft,
  editingIndex: number | null = null
): TaskLinkChip[] => {
  const cleanDraft = sanitizeTaskLinkChip(draft);
  if (!cleanDraft) return chips;

  const next = [...chips];
  if (editingIndex !== null && editingIndex >= 0 && editingIndex < next.length) {
    next[editingIndex] = cleanDraft;
    return next;
  }

  const key = cleanDraft.url.toLowerCase();
  const existingIdx = next.findIndex((c) => c.url.trim().toLowerCase() === key);
  if (existingIdx >= 0) {
    next[existingIdx] = cleanDraft;
    return next;
  }
  return [...next, cleanDraft];
};

interface LinkChipsEditorProps {
  chips: TaskLinkChip[];
  onChange: (nextChips: TaskLinkChip[]) => void;
  draft: LinkChipDraft;
  onDraftChange: (nextDraft: LinkChipDraft) => void;
  editingIndex: number | null;
  onEditingIndexChange: (index: number | null) => void;
  urlPlaceholder: string;
  disabled?: boolean;
}

export const LinkChipsEditor: React.FC<LinkChipsEditorProps> = ({
  chips,
  onChange,
  draft,
  onDraftChange,
  editingIndex,
  onEditingIndexChange,
  urlPlaceholder,
  disabled = false,
}) => {
  const { pick } = useLanguage();
  const [duplicateNotice, setDuplicateNotice] = useState(false);

  const handleUrlChange = (newUrl: string) => {
    setDuplicateNotice(false);
    const auto = autoDetectLinkChip(newUrl);
    const shouldAutoIcon = !draft.icon || draft.icon === 'link' || !draft.url;
    const shouldAutoLabel = !draft.label;
    onDraftChange({
      url: newUrl,
      icon: shouldAutoIcon ? auto.icon : draft.icon,
      label: shouldAutoLabel ? auto.suggestedLabel : draft.label,
    });
  };

  const handleCommitDraft = () => {
    const clean = sanitizeTaskLinkChip(draft);
    if (!clean) return;

    const key = clean.url.toLowerCase();
    const existingIdx = chips.findIndex((c) => c.url.trim().toLowerCase() === key);

    if (editingIndex !== null && editingIndex >= 0 && editingIndex < chips.length) {
      const next = [...chips];
      next[editingIndex] = clean;
      onChange(next);
      onEditingIndexChange(null);
      onDraftChange(EMPTY_LINK_DRAFT);
      return;
    }

    if (existingIdx >= 0) {
      const next = [...chips];
      next[existingIdx] = clean;
      onChange(next);
      setDuplicateNotice(true);
      onDraftChange(EMPTY_LINK_DRAFT);
      return;
    }

    onChange([...chips, clean]);
    onDraftChange(EMPTY_LINK_DRAFT);
  };

  const handleStartEdit = (index: number) => {
    const target = chips[index];
    if (!target) return;
    setDuplicateNotice(false);
    onEditingIndexChange(index);
    onDraftChange({
      url: target.url,
      label: target.label || '',
      icon: target.icon || 'link',
    });
  };

  const handleCancelEdit = () => {
    onEditingIndexChange(null);
    onDraftChange(EMPTY_LINK_DRAFT);
  };

  const handleMoveChip = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= chips.length) return;
    const next = [...chips];
    const temp = next[index];
    next[index] = next[targetIndex];
    next[targetIndex] = temp;
    onChange(next);

    if (editingIndex === index) {
      onEditingIndexChange(targetIndex);
    } else if (editingIndex === targetIndex) {
      onEditingIndexChange(index);
    }
  };

  const handleRemoveChip = (index: number) => {
    const next = chips.filter((_, idx) => idx !== index);
    onChange(next);
    if (editingIndex === index) {
      onEditingIndexChange(null);
      onDraftChange(EMPTY_LINK_DRAFT);
    } else if (editingIndex !== null && editingIndex > index) {
      onEditingIndexChange(editingIndex - 1);
    }
  };

  const hasDraftUrl = Boolean(draft.url.trim());

  return (
    <div className="space-y-2.5">
      {/* Existing Attached Chips */}
      {chips.length > 0 && (
        <div className="space-y-1.5">
          {chips.map((chip, idx) => {
            const isBeingEdited = editingIndex === idx;
            const displayHost = chip.url
              .replace(/^https?:\/\/(www\.)?/i, '')
              .split('/')[0];
            return (
              <div
                key={`${chip.url}-${idx}`}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border transition ${
                  isBeingEdited
                    ? 'bg-purple-50 border-purple-400 ring-1 ring-purple-300/60'
                    : 'bg-slate-50/90 border-purple-100/90 hover:border-purple-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="h-6 w-6 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                    {renderChipIcon(chip.icon, 'w-3.5 h-3.5')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-800 truncate leading-tight">
                      {chip.label || displayHost || 'Link'}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate leading-tight">
                      {displayHost || chip.url}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  {chips.length > 1 && (
                    <>
                      <button
                        type="button"
                        data-sound="switch"
                        disabled={disabled || idx === 0}
                        onClick={() => handleMoveChip(idx, -1)}
                        className="h-6 w-6 rounded-lg text-slate-400 hover:text-purple-700 hover:bg-purple-100 disabled:opacity-25 disabled:hover:bg-transparent flex items-center justify-center transition"
                        title={pick('Move up', 'เลื่อนขึ้น')}
                        aria-label={pick('Move up', 'เลื่อนขึ้น')}
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        data-sound="switch"
                        disabled={disabled || idx === chips.length - 1}
                        onClick={() => handleMoveChip(idx, 1)}
                        className="h-6 w-6 rounded-lg text-slate-400 hover:text-purple-700 hover:bg-purple-100 disabled:opacity-25 disabled:hover:bg-transparent flex items-center justify-center transition"
                        title={pick('Move down', 'เลื่อนลง')}
                        aria-label={pick('Move down', 'เลื่อนลง')}
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleStartEdit(idx)}
                    className="h-6 w-6 rounded-lg text-slate-400 hover:text-purple-700 hover:bg-purple-100 flex items-center justify-center transition"
                    title={pick('Edit link', 'แก้ไขลิงก์')}
                    aria-label={pick('Edit link', 'แก้ไขลิงก์')}
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRemoveChip(idx)}
                    className="h-6 w-6 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition"
                    title={pick('Remove link', 'ลบลิงก์')}
                    aria-label={pick('Remove link', 'ลบลิงก์')}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Link Input */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <input
            type="url"
            value={draft.url}
            onChange={(e) => handleUrlChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && hasDraftUrl) {
                e.preventDefault();
                handleCommitDraft();
              }
            }}
            placeholder={urlPlaceholder}
            disabled={disabled}
            className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-purple-200/80 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/25 focus:border-purple-500 transition placeholder:text-slate-400"
          />
          <button
            type="button"
            disabled={disabled || !hasDraftUrl}
            onClick={handleCommitDraft}
            className="shrink-0 inline-flex items-center gap-1 h-[36px] sm:h-[38px] px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-2xs transition disabled:opacity-40"
          >
            {editingIndex !== null ? (
              <>
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{pick('Save', 'บันทึก')}</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{pick('Add', 'เพิ่ม')}</span>
              </>
            )}
          </button>
          {editingIndex !== null && (
            <button
              type="button"
              disabled={disabled}
              onClick={handleCancelEdit}
              className="shrink-0 h-[36px] sm:h-[38px] px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition"
            >
              {pick('Cancel', 'ยกเลิก')}
            </button>
          )}
        </div>

        {duplicateNotice && (
          <p className="text-[11px] font-semibold text-purple-700">
            {pick('Updated existing link with the same URL.', 'อัปเดตลิงก์เดิมที่มี URL เดียวกันแล้ว')}
          </p>
        )}

        <SmoothCollapse isOpen={hasDraftUrl} unmountOnExit durationMs={200}>
          <div className="space-y-2.5 pt-0.5">
            <input
              type="text"
              value={draft.label}
              onChange={(e) => onDraftChange({ ...draft, label: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && hasDraftUrl) {
                  e.preventDefault();
                  handleCommitDraft();
                }
              }}
              placeholder={pick('Short chip label (e.g. Slides, Repo...)', 'ชื่อสั้น ๆ ของลิงก์ (เช่น สไลด์, โฟลเดอร์ส่งงาน...)')}
              disabled={disabled}
              className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-purple-200/80 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/25 focus:border-purple-500 transition placeholder:text-slate-400"
            />

            <div className="flex flex-wrap items-center gap-1.5">
              {CHIP_ICON_OPTIONS.map((opt) => {
                const IconComp = opt.icon;
                const isSelected = draft.icon === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onDraftChange({ ...draft, icon: opt.id })}
                    className={`p-1.5 rounded-lg border transition-all ${
                      isSelected
                        ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                        : 'bg-white text-slate-500 border-purple-100 hover:bg-purple-50 hover:text-purple-700'
                    }`}
                    title={opt.label}
                    disabled={disabled}
                  >
                    <IconComp className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-purple-100/80">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                  {pick('Preview', 'ตัวอย่าง')}
                </span>
                <TaskSmartChip
                  chip={{
                    url: draft.url,
                    label: draft.label || undefined,
                    icon: draft.icon,
                  }}
                />
              </div>
              <span className="text-[10px] text-slate-400 font-medium shrink-0">
                {pick('Press Enter or + Add', 'กด Enter หรือ + เพิ่ม')}
              </span>
            </div>
          </div>
        </SmoothCollapse>
      </div>
    </div>
  );
};
