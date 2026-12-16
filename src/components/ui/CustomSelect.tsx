import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

export interface CustomSelectOption {
  value: string;
  label: string;
  color?: string;
  badge?: string;
  subtitle?: string;
}

interface CustomSelectProps {
  id?: string;
  value: string;
  options: CustomSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  sheetTitle?: string;
  className?: string;
  showColorDot?: boolean;
  ariaLabel?: string;
}

interface DesktopMenuPos {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  id,
  value,
  options,
  onChange,
  disabled = false,
  placeholder = 'Select...',
  sheetTitle,
  className = '',
  showColorDot = true,
  ariaLabel,
}) => {
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [menuPos, setMenuPos] = useState<DesktopMenuPos | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  const updatePosition = () => {
    const mobile = window.innerWidth < 640;
    setIsMobileViewport(mobile);
    if (mobile || !triggerRef.current) {
      setMenuPos(null);
      return;
    }

    const rect = triggerRef.current.getBoundingClientRect();
    const minWidth = Math.max(rect.width, 196);
    const clampedWidth = Math.min(minWidth, window.innerWidth - 16);
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - clampedWidth - 8);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const estimatedHeight = Math.min(272, options.length * 40 + 16);

    if (spaceBelow >= Math.min(estimatedHeight, 180) || spaceBelow >= spaceAbove) {
      setMenuPos({
        top: rect.bottom + 6,
        left,
        width: clampedWidth,
        maxHeight: Math.max(140, Math.min(280, spaceBelow)),
      });
    } else {
      setMenuPos({
        bottom: window.innerHeight - rect.top + 6,
        left,
        width: clampedWidth,
        maxHeight: Math.max(140, Math.min(280, spaceAbove)),
      });
    }
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
  }, [isOpen, options.length]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleResize = () => updatePosition();
    const handleScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      if (!isMobileViewport) {
        updatePosition();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [isOpen, isMobileViewport]);

  const handleSelect = (optValue: string) => {
    onChange(optValue);
    setIsOpen(false);
  };

  const renderOptionsList = (mobile: boolean) => (
    <div className={mobile ? 'space-y-1 p-2 overflow-y-auto' : 'p-1.5 space-y-0.5 overflow-y-auto'}>
      {options.map((opt) => {
        const isSelected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="option"
            aria-selected={isSelected}
            data-sound="switch"
            onClick={() => handleSelect(opt.value)}
            className={`w-full flex items-center justify-between gap-2.5 text-left transition-colors ${
              mobile ? 'px-3.5 py-3 rounded-2xl text-sm' : 'px-2.5 py-2 rounded-xl text-xs sm:text-sm'
            } ${
              isSelected
                ? 'bg-purple-100/85 text-purple-950 font-bold'
                : 'text-slate-700 hover:bg-purple-50/90 font-medium'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              {showColorDot && opt.color && (
                <span
                  className={`rounded-full shrink-0 border border-black/10 shadow-2xs ${
                    mobile ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'
                  }`}
                  style={{ backgroundColor: opt.color }}
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate">{opt.label}</span>
                  {opt.badge && (
                    <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-extrabold shrink-0">
                      {opt.badge}
                    </span>
                  )}
                </div>
                {opt.subtitle && (
                  <p className="text-[11px] text-slate-400 font-medium truncate mt-0.5">
                    {opt.subtitle}
                  </p>
                )}
              </div>
            </div>

            {isSelected && (
              <span className="h-5 w-5 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                <Check className="w-3 h-3 stroke-[3]" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        data-sound="switch"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`w-full h-10 rounded-xl border px-2.5 text-left text-xs sm:text-sm transition flex items-center justify-between gap-1.5 focus:outline-none disabled:opacity-50 ${
          isOpen
            ? 'bg-white border-purple-500 ring-2 ring-purple-400/30 text-slate-900'
            : 'border-purple-200/90 bg-slate-50/70 hover:bg-white hover:border-purple-300 text-slate-900'
        } ${className}`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {showColorDot && selectedOption?.color && (
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10"
              style={{ backgroundColor: selectedOption.color }}
            />
          )}
          <span
            className={`truncate font-semibold ${
              selectedOption ? 'text-slate-900' : 'text-slate-400'
            }`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-purple-500 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen &&
        createPortal(
          isMobileViewport ? (
            <div
              className="modal-backdrop-enter fixed inset-0 z-[10050] bg-slate-950/45 backdrop-blur-[2px] flex items-end justify-center p-2.5"
              onClick={(e) => {
                if (e.target === e.currentTarget) setIsOpen(false);
              }}
            >
              <div
                ref={menuRef}
                role="listbox"
                aria-label={sheetTitle || ariaLabel || placeholder}
                className="modal-enter w-full max-w-md max-h-[68dvh] flex flex-col rounded-3xl bg-white border border-purple-200/90 shadow-[0_24px_60px_rgba(30,11,69,0.35)] overflow-hidden"
              >
                <div className="flex justify-center pt-2 pb-1 shrink-0">
                  <span className="w-10 h-1 rounded-full bg-slate-200" />
                </div>
                <div className="flex items-center justify-between px-4 pb-2.5 pt-1 border-b border-purple-100 shrink-0">
                  <span className="text-sm font-extrabold text-slate-900 truncate">
                    {sheetTitle || placeholder}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label={t.common.close}
                    className="h-8 w-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {renderOptionsList(true)}
              </div>
            </div>
          ) : menuPos ? (
            <div
              ref={menuRef}
              role="listbox"
              aria-label={sheetTitle || ariaLabel || placeholder}
              style={{
                position: 'fixed',
                top: menuPos.top,
                bottom: menuPos.bottom,
                left: menuPos.left,
                width: menuPos.width,
                maxHeight: menuPos.maxHeight,
              }}
              className="modal-enter z-[10050] flex flex-col rounded-2xl bg-white border border-purple-200/95 shadow-[0_18px_42px_rgba(59,7,100,0.22)] overflow-hidden"
            >
              {renderOptionsList(false)}
            </div>
          ) : null,
          document.body
        )}
    </>
  );
};
