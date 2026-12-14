import { useCallback, useEffect, useRef, useState } from 'react';
import { playSwitchSound } from '@/utils/audio';

interface UseCalendarSwipeOptions {
  enabled: boolean;
  onSwipePrev: () => void;
  onSwipeNext: () => void;
}

const DIRECTION_LOCK_PX = 10;
const COMMIT_DISTANCE_PX = 50;
const FLICK_MIN_DISTANCE_PX = 24;
const FLICK_VELOCITY_PX_MS = 0.3;
const MAX_FOLLOW_OFFSET_PX = 96;
const WHEEL_X_THRESHOLD = 65;
const WHEEL_COOLDOWN_MS = 360;
const VERTICAL_SCROLL_GUARD_MS = 320;

/**
 * Native-feeling 60–120fps horizontal calendar navigation hook for BOTH Touch & Desktop:
 * - Touch: smooth finger-following horizontal swipe (locks strictly to horizontal axis).
 * - Desktop Mouse Drag: drag left/right on empty calendar space or day cells (automatically yields to task chip drag).
 * - Desktop Trackpad & Shift+Wheel: strict 2-finger horizontal swipe (never hijacks normal vertical scrolling) or Shift + scroll wheel.
 * - Zero React re-renders during drag via direct GPU `translate3d` updates.
 */
export const useCalendarSwipe = ({
  enabled,
  onSwipePrev,
  onSwipeNext,
}: UseCalendarSwipeOptions) => {
  const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const enabledRef = useRef(enabled);
  const onPrevRef = useRef(onSwipePrev);
  const onNextRef = useRef(onSwipeNext);
  enabledRef.current = enabled;
  onPrevRef.current = onSwipePrev;
  onNextRef.current = onSwipeNext;

  const isAnimatingRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const exitTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const resetTrackInstant = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    track.style.transition = 'none';
    track.style.transform = 'translate3d(0px, 0px, 0px)';
    track.style.opacity = '1';
  }, []);

  const snapBackTrack = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    track.style.transition =
      'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease-out';
    track.style.transform = 'translate3d(0px, 0px, 0px)';
    track.style.opacity = '1';
  }, []);

  const animateStep = useCallback(
    (direction: 'prev' | 'next', playAudio = true) => {
      if (isAnimatingRef.current) return;
      clearTimers();

      if (playAudio) {
        playSwitchSound();
      }

      const track = trackRef.current;
      const runDateChange = () => {
        if (direction === 'next') onNextRef.current();
        else onPrevRef.current();
      };

      if (!track) {
        runDateChange();
        return;
      }

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        runDateChange();
        return;
      }

      isAnimatingRef.current = true;
      const exitX = direction === 'next' ? -44 : 44;
      const enterX = direction === 'next' ? 38 : -38;

      track.style.transition =
        'transform 95ms cubic-bezier(0.4, 0, 1, 1), opacity 95ms ease-in';
      track.style.transform = `translate3d(${exitX}px, 0px, 0px)`;
      track.style.opacity = '0.28';

      exitTimerRef.current = window.setTimeout(() => {
        exitTimerRef.current = null;
        runDateChange();

        const liveTrack = trackRef.current;
        if (!liveTrack) {
          isAnimatingRef.current = false;
          return;
        }

        liveTrack.style.transition = 'none';
        liveTrack.style.transform = `translate3d(${enterX}px, 0px, 0px)`;
        liveTrack.style.opacity = '0.35';

        // Force reflow so the browser commits the starting frame before gliding in
        void liveTrack.offsetWidth;

        liveTrack.style.transition =
          'transform 210ms cubic-bezier(0.22, 1, 0.36, 1), opacity 190ms ease-out';
        liveTrack.style.transform = 'translate3d(0px, 0px, 0px)';
        liveTrack.style.opacity = '1';

        settleTimerRef.current = window.setTimeout(() => {
          settleTimerRef.current = null;
          isAnimatingRef.current = false;
        }, 220);
      }, 95);
    },
    [clearTimers]
  );

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  const bindContainer = useCallback((node: HTMLDivElement | null) => {
    setContainerEl(node);
  }, []);

  useEffect(() => {
    const el = containerEl;
    if (!el) return;

    // Shared drag state for touch OR desktop mouse drag
    let trackingSource: 'none' | 'touch' | 'mouse' = 'none';
    let lock: 'none' | 'horizontal' | 'vertical' = 'none';
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let lastDx = 0;
    let rafId: number | null = null;
    let pendingDx = 0;
    let prevBodyCursor = '';
    let prevBodyUserSelect = '';

    // Wheel state (strict horizontal trackpad swipe + Shift+wheel only)
    let wheelAccumX = 0;
    let wheelResetTimer: number | null = null;
    let lastWheelTriggerAt = 0;
    let lastVerticalScrollAt = 0;

    const flushTrackOffset = () => {
      rafId = null;
      const track = trackRef.current;
      if (!track || lock !== 'horizontal') return;
      const damped =
        Math.sign(pendingDx) *
        Math.min(MAX_FOLLOW_OFFSET_PX, Math.abs(pendingDx) * 0.58);
      const progress = Math.min(1, Math.abs(damped) / MAX_FOLLOW_OFFSET_PX);
      track.style.transition = 'none';
      track.style.transform = `translate3d(${damped.toFixed(1)}px, 0px, 0px)`;
      track.style.opacity = String((1 - progress * 0.25).toFixed(3));
    };

    const restoreMouseDragStyles = () => {
      if (prevBodyCursor !== '__unset__') {
        document.body.style.cursor = prevBodyCursor;
        document.body.style.userSelect = prevBodyUserSelect;
        prevBodyCursor = '__unset__';
      }
    };
    prevBodyCursor = '__unset__';

    const finishDrag = (isCancel: boolean) => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }

      if (trackingSource === 'mouse') {
        restoreMouseDragStyles();
      }

      if (trackingSource === 'none') return;
      trackingSource = 'none';

      if (lock !== 'horizontal') {
        lock = 'none';
        return;
      }
      lock = 'none';

      suppressClickUntilRef.current = Date.now() + 240;

      if (isCancel || !enabledRef.current) {
        snapBackTrack();
        return;
      }

      const elapsed = Math.max(1, performance.now() - startTime);
      const velocity = Math.abs(lastDx) / elapsed;
      const shouldCommit =
        Math.abs(lastDx) >= COMMIT_DISTANCE_PX ||
        (Math.abs(lastDx) >= FLICK_MIN_DISTANCE_PX && velocity >= FLICK_VELOCITY_PX_MS);

      if (shouldCommit) {
        animateStep(lastDx < 0 ? 'next' : 'prev', true);
      } else {
        snapBackTrack();
      }
    };

    // --- Touch Swipe ---
    const handleTouchStart = (e: TouchEvent) => {
      if (!enabledRef.current || isAnimatingRef.current) return;
      if (e.touches.length !== 1) return;

      const touch = e.touches[0];
      trackingSource = 'touch';
      lock = 'none';
      startX = touch.clientX;
      startY = touch.clientY;
      startTime = performance.now();
      lastDx = 0;
      pendingDx = 0;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (trackingSource !== 'touch') return;
      if (!enabledRef.current) {
        trackingSource = 'none';
        lock = 'none';
        resetTrackInstant();
        return;
      }
      if (e.touches.length !== 1) {
        finishDrag(true);
        return;
      }

      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (lock === 'none') {
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        if (absX < DIRECTION_LOCK_PX && absY < DIRECTION_LOCK_PX) return;

        if (absX > absY * 1.2) {
          lock = 'horizontal';
        } else {
          lock = 'vertical';
          trackingSource = 'none';
          return;
        }
      }

      if (lock === 'horizontal') {
        if (e.cancelable) {
          e.preventDefault();
        }
        lastDx = dx;
        pendingDx = dx;
        if (rafId === null) {
          rafId = window.requestAnimationFrame(flushTrackOffset);
        }
      }
    };

    const handleTouchEnd = () => {
      if (trackingSource === 'touch') finishDrag(false);
    };

    const handleTouchCancel = () => {
      if (trackingSource === 'touch') finishDrag(true);
    };

    // --- Desktop Mouse Drag-to-Swipe (yields cleanly to task chips & buttons) ---
    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (!enabledRef.current || isAnimatingRef.current) return;

      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl?.closest(
          '[data-calendar-drag-item="true"], button, a, input, select, textarea, [data-no-calendar-swipe="true"]'
        )
      ) {
        return;
      }

      trackingSource = 'mouse';
      lock = 'none';
      startX = e.clientX;
      startY = e.clientY;
      startTime = performance.now();
      lastDx = 0;
      pendingDx = 0;
    };

    const handleWindowMouseMove = (e: MouseEvent) => {
      if (trackingSource !== 'mouse') return;
      if (!enabledRef.current) {
        finishDrag(true);
        return;
      }

      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (lock === 'none') {
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        if (absX < DIRECTION_LOCK_PX && absY < DIRECTION_LOCK_PX) return;

        if (absX > absY * 1.15) {
          lock = 'horizontal';
          prevBodyCursor = document.body.style.cursor;
          prevBodyUserSelect = document.body.style.userSelect;
          document.body.style.cursor = 'grabbing';
          document.body.style.userSelect = 'none';
        } else {
          lock = 'vertical';
          trackingSource = 'none';
          return;
        }
      }

      if (lock === 'horizontal') {
        lastDx = dx;
        pendingDx = dx;
        if (rafId === null) {
          rafId = window.requestAnimationFrame(flushTrackOffset);
        }
      }
    };

    const handleWindowMouseUp = () => {
      if (trackingSource === 'mouse') finishDrag(false);
    };

    // --- Desktop Trackpad Horizontal Swipe & Shift+Wheel (Never hijacks normal vertical scroll) ---
    const handleWheel = (e: WheelEvent) => {
      if (!enabledRef.current || isAnimatingRef.current) return;

      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      const now = performance.now();

      // Explicit Shift + mouse wheel horizontal navigation
      if (e.shiftKey && (absX >= 6 || absY >= 6)) {
        if (e.cancelable) e.preventDefault();
        if (now - lastWheelTriggerAt < WHEEL_COOLDOWN_MS) return;

        const delta = absX >= absY ? e.deltaX : e.deltaY;
        wheelAccumX += delta;
        if (wheelResetTimer !== null) window.clearTimeout(wheelResetTimer);
        wheelResetTimer = window.setTimeout(() => {
          wheelAccumX = 0;
          wheelResetTimer = null;
        }, 150);

        if (Math.abs(wheelAccumX) >= 32) {
          const direction = wheelAccumX > 0 ? 'next' : 'prev';
          wheelAccumX = 0;
          lastWheelTriggerAt = now;
          animateStep(direction, true);
        }
        return;
      }

      // If vertical motion is present or dominant, let the browser scroll vertically and suppress horizontal jitter
      if (absY >= 3 && absX <= absY * 1.8) {
        lastVerticalScrollAt = now;
        wheelAccumX = 0;
        return;
      }

      // Ignore lingering diagonal/horizontal inertia immediately after vertical touchpad scrolling
      if (now - lastVerticalScrollAt < VERTICAL_SCROLL_GUARD_MS) {
        return;
      }

      // Strictly horizontal 2-finger trackpad swipe
      const isStrongHorizontalIntent = absX > absY * 1.8 && absX >= 8;
      if (!isStrongHorizontalIntent) return;

      if (e.cancelable) e.preventDefault();
      if (now - lastWheelTriggerAt < WHEEL_COOLDOWN_MS) return;

      wheelAccumX += e.deltaX;
      if (wheelResetTimer !== null) window.clearTimeout(wheelResetTimer);
      wheelResetTimer = window.setTimeout(() => {
        wheelAccumX = 0;
        wheelResetTimer = null;
      }, 150);

      if (Math.abs(wheelAccumX) >= WHEEL_X_THRESHOLD) {
        const direction = wheelAccumX > 0 ? 'next' : 'prev';
        wheelAccumX = 0;
        lastWheelTriggerAt = now;
        animateStep(direction, true);
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', handleTouchCancel, { passive: true });
    el.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleWindowMouseMove, { passive: true });
    window.addEventListener('mouseup', handleWindowMouseUp);
    el.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (wheelResetTimer !== null) window.clearTimeout(wheelResetTimer);
      restoreMouseDragStyles();
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchCancel);
      el.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
      el.removeEventListener('wheel', handleWheel);
    };
  }, [containerEl, animateStep, resetTrackInstant, snapBackTrack]);

  const shouldSuppressSwipeClick = useCallback(() => {
    return Date.now() < suppressClickUntilRef.current;
  }, []);

  return {
    bindContainer,
    trackRef,
    animateStep,
    shouldSuppressSwipeClick,
  };
};
