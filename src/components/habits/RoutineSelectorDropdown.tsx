import React, { useEffect, useState } from 'react';
import { ChevronDown, Layers, Settings2 } from 'lucide-react';
import { HabitSet } from '@/types';
import { DEFAULT_PRESET_COLOR } from '@/constants/defaults';
import { useLanguage } from '@/context/LanguageContext';

interface RoutineSelectorDropdownProps {
  habitSets: HabitSet[];
  selectedSetId: string;
  onSelect: (setId: string) => void;
  includeAllOption?: boolean;
  allOptionLabel?: string;
  headerLabel?: string;
  showActivePill?: boolean;
  onManage?: () => void;
  manageLabel?: string;
  className?: string;
}

export const RoutineSelectorDropdown: React.FC<RoutineSelectorDropdownProps> = ({
  habitSets,
  selectedSetId,
  onSelect,
  includeAllOption = false,
  allOptionLabel,
  headerLabel,
  showActivePill = true,
  onManage,
  manageLabel,
  className = '',
}) => {
  const { t } = useLanguage();
  const resolvedAllLabel = allOptionLabel ?? t.habits.allRoutines;
  const resolvedHeaderLabel = headerLabel ?? t.habits.selectRoutine;
  const resolvedManageLabel = manageLabel ?? t.habits.manageRoutines;
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.routine-dropdown-container')) {
        setIsOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [isOpen]);

  const selectedSet = habitSets.find((s) => s.id === selectedSetId);
  const displayName =
    includeAllOption && selectedSetId === 'all'
      ? resolvedAllLabel
      : selectedSet?.name || habitSets[0]?.name || 'General';
  const dotColor =
    includeAllOption && selectedSetId === 'all'
      ? '#9333EA'
      : selectedSet?.color || DEFAULT_PRESET_COLOR;

  return (
    <div className={`relative routine-dropdown-container min-w-0 ${className}`}>
      <button
        type="button"
        data-sound="switch"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex h-9 w-full items-center justify-between rounded-xl bg-purple-50/80 hover:bg-purple-100/80 px-2.5 sm:px-3 text-xs sm:text-sm font-semibold text-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 truncate">
          <Layers className="h-3.5 w-3.5 flex-shrink-0 text-purple-600" />
          <span
            className="h-2 w-2 flex-shrink-0 rounded-full"
            style={{ backgroundColor: dotColor }}
          />
          <span className="truncate font-bold text-slate-900">{displayName}</span>
        </div>
        <ChevronDown
          className={`ml-1.5 h-3.5 w-3.5 flex-shrink-0 text-purple-500 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="modal-enter absolute left-0 top-full z-[120] mt-1.5 w-60 rounded-2xl border border-purple-200 bg-white py-1.5 shadow-[0_16px_36px_rgba(88,28,135,0.22)]">
          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {resolvedHeaderLabel}
          </div>

          <div className="max-h-56 overflow-y-auto">
            {includeAllOption && (
              <button
                type="button"
                data-sound="switch"
                onClick={() => {
                  onSelect('all');
                  setIsOpen(false);
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors hover:bg-purple-50 sm:text-sm ${
                  selectedSetId === 'all' ? 'bg-purple-50 font-bold text-purple-900' : 'text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-purple-600" />
                  <span className="truncate">{resolvedAllLabel}</span>
                </div>
              </button>
            )}

            {habitSets.map((set) => {
              const isSelected = set.id === selectedSetId;
              return (
                <button
                  key={set.id}
                  type="button"
                  data-sound="switch"
                  onClick={() => {
                    onSelect(set.id);
                    setIsOpen(false);
                  }}
                  className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors hover:bg-purple-50 sm:text-sm ${
                    isSelected ? 'bg-purple-50 font-bold text-purple-900' : 'text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span
                      className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                      style={{ backgroundColor: set.color || DEFAULT_PRESET_COLOR }}
                    />
                    <span className="truncate">{set.name}</span>
                  </div>
                  {showActivePill && set.isActive && (
                    <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 shrink-0">
                      {t.common.active}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {onManage && (
            <div className="mt-1 border-t border-purple-100 pt-1 px-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onManage();
                }}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-purple-700 hover:bg-purple-50 transition-colors"
              >
                <Settings2 className="h-3.5 w-3.5 text-purple-600 shrink-0" />
                <span>{resolvedManageLabel}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
