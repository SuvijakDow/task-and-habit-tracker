import { useEffect, useState } from 'react';

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface ModalTransitionState {
  /** True while the modal should stay mounted in the DOM (open or playing exit animation). */
  shouldRender: boolean;
  /** True while the smooth exit animation is playing. */
  isClosing: boolean;
  /** Class for the backdrop overlay (`modal-backdrop-enter` / `modal-backdrop-exit`). */
  backdropClass: string;
  /** Class for the modal surface panel (`modal-enter` / `modal-exit`). */
  panelClass: string;
}

/**
 * Zero-flicker modal mount/unmount lifecycle hook.
 *
 * - Opens synchronously on the first frame `isOpen` turns true (0ms delay).
 * - Immediately applies `.modal-backdrop-exit` & `.modal-exit` (`pointer-events-none`)
 *   on the first frame `isOpen` turns false, then unmounts cleanly after `exitDurationMs`.
 * - Rapid close -> re-open cancels the pending unmount cleanly without glitches.
 * - Respects `prefers-reduced-motion: reduce` (unmounts instantly).
 */
export function useModalTransition(
  isOpen: boolean,
  exitDurationMs = 170
): ModalTransitionState {
  const [mounted, setMounted] = useState<boolean>(isOpen);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      return;
    }

    if (!mounted) return;

    if (prefersReducedMotion() || exitDurationMs <= 0) {
      setMounted(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setMounted(false);
    }, exitDurationMs);

    return () => window.clearTimeout(timer);
  }, [isOpen, mounted, exitDurationMs]);

  const reduced = prefersReducedMotion();
  const shouldRender = isOpen || (!reduced && mounted);
  const isClosing = !isOpen && shouldRender;

  return {
    shouldRender,
    isClosing,
    backdropClass: isClosing ? 'modal-backdrop-exit' : 'modal-backdrop-enter',
    panelClass: isClosing ? 'modal-exit' : 'modal-enter',
  };
}
