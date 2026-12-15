import React, { useEffect, useRef, useState } from 'react';

interface SmoothCollapseProps {
  isOpen: boolean;
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  /** Unmount children after close animation finishes (ideal for large lists or autoFocus forms). */
  unmountOnExit?: boolean;
  /** Switch to overflow-visible once fully expanded so popovers/rings inside are never clipped. */
  allowOverflowWhenOpen?: boolean;
  /** Transition duration in milliseconds (default: 240). */
  durationMs?: number;
}

/**
 * Hardware-friendly CSS Grid accordion (`grid-template-rows: 0fr -> 1fr`)
 * with smooth opacity ease, zero hardcoded max-height lag, and reduced-motion support.
 */
export const SmoothCollapse: React.FC<SmoothCollapseProps> = ({
  isOpen,
  children,
  className = '',
  innerClassName = '',
  unmountOnExit = false,
  allowOverflowWhenOpen = true,
  durationMs = 240,
}) => {
  const [shouldRender, setShouldRender] = useState<boolean>(isOpen || !unmountOnExit);
  const [visualOpen, setVisualOpen] = useState<boolean>(isOpen);
  const [settledOpen, setSettledOpen] = useState<boolean>(isOpen);
  const shouldRenderRef = useRef(shouldRender);
  shouldRenderRef.current = shouldRender;
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf1: number | null = null;
    let raf2: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    if (isOpen) {
      if (unmountOnExit && !shouldRenderRef.current) {
        shouldRenderRef.current = true;
        setShouldRender(true);
        setVisualOpen(false);
        setSettledOpen(false);
        raf1 = requestAnimationFrame(() => {
          raf2 = requestAnimationFrame(() => {
            setVisualOpen(true);
          });
        });
      } else {
        setVisualOpen(true);
      }
      if (allowOverflowWhenOpen) {
        timer = setTimeout(() => setSettledOpen(true), durationMs + 50);
      }
    } else {
      setSettledOpen(false);
      setVisualOpen(false);
      if (unmountOnExit) {
        timer = setTimeout(() => {
          shouldRenderRef.current = false;
          setShouldRender(false);
        }, durationMs + 40);
      }
    }

    return () => {
      if (raf1 !== null) cancelAnimationFrame(raf1);
      if (raf2 !== null) cancelAnimationFrame(raf2);
      if (timer !== null) clearTimeout(timer);
    };
  }, [isOpen, unmountOnExit, allowOverflowWhenOpen, durationMs]);

  // Keep non-focusable while closed
  useEffect(() => {
    const el = containerRef.current as (HTMLDivElement & { inert?: boolean }) | null;
    if (!el) return;
    if ('inert' in el) {
      el.inert = !isOpen;
    }
  }, [isOpen, shouldRender]);

  if (unmountOnExit && !shouldRender) {
    return null;
  }

  const useOverflowVisible = allowOverflowWhenOpen && settledOpen && visualOpen;

  return (
    <div
      ref={containerRef}
      aria-hidden={!isOpen}
      className={`grid grid-cols-[minmax(0,1fr)] min-w-0 w-full transition-[grid-template-rows,opacity] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
        visualOpen
          ? 'grid-rows-[1fr] opacity-100'
          : 'grid-rows-[0fr] opacity-0 pointer-events-none'
      } ${className}`}
      style={{ transitionDuration: `${durationMs}ms` }}
    >
      <div
        className={`min-h-0 min-w-0 w-full ${
          useOverflowVisible ? 'overflow-visible' : 'overflow-hidden'
        } ${innerClassName}`}
      >
        {children}
      </div>
    </div>
  );
};
