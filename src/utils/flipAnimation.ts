/**
 * Zero-distortion FLIP (First, Last, Invert, Play) layout animation engine
 * powered by the native Web Animations API.
 *
 * - Sibling elements that move glide smoothly via GPU `translate3d`.
 * - Expanding elements unroll via `clip-path: inset(... round 16px)` + `translate3d`
 *   so text, charts, and circular gauges NEVER distort or squish.
 * - Rapid clicks cancel in-flight animations cleanly and capture live visual bounds.
 */

export interface FlipSnapshot {
  rects: Map<string, DOMRect>;
}

const activeAnimations = new WeakMap<HTMLElement, Animation>();

const prefersReducedMotion = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

/**
 * Capture current visual bounding rects for all elements matching `[data-flip-id]`
 * inside `container` right BEFORE triggering a React state update that alters layout.
 */
export const captureFlipSnapshot = (
  container: HTMLElement | null,
  selector = '[data-habit-card-id]',
  idAttr = 'data-habit-card-id'
): FlipSnapshot | null => {
  if (!container || prefersReducedMotion()) return null;

  const rects = new Map<string, DOMRect>();
  const elements = container.querySelectorAll<HTMLElement>(selector);

  elements.forEach((el) => {
    const id = el.getAttribute(idAttr);
    if (!id) return;

    // Measure current live visual rect (including any in-flight animation position),
    // then cancel the old animation so the next layout measurement is clean.
    const rect = el.getBoundingClientRect();
    rects.set(id, rect);

    const running = activeAnimations.get(el);
    if (running) {
      running.cancel();
      activeAnimations.delete(el);
    }
  });

  return rects.size > 0 ? { rects } : null;
};

export interface PlayFlipOptions {
  selector?: string;
  idAttr?: string;
  duration?: number;
  easing?: string;
  borderRadiusPx?: number;
  priorityId?: string | null;
}

/**
 * Play smooth FLIP animations inside `useLayoutEffect` right AFTER React commits
 * the new DOM layout (before the browser paints).
 */
export const playFlipSnapshot = (
  container: HTMLElement | null,
  snapshot: FlipSnapshot | null,
  options: PlayFlipOptions = {}
): void => {
  if (!container || !snapshot || prefersReducedMotion()) return;

  const {
    selector = '[data-habit-card-id]',
    idAttr = 'data-habit-card-id',
    duration = 380,
    easing = 'cubic-bezier(0.22, 1, 0.36, 1)',
    borderRadiusPx = 16,
    priorityId = null,
  } = options;

  const elements = container.querySelectorAll<HTMLElement>(selector);

  elements.forEach((el) => {
    const id = el.getAttribute(idAttr);
    if (!id) return;
    const first = snapshot.rects.get(id);
    if (!first) return;

    const last = el.getBoundingClientRect();
    const dx = first.left - last.left;
    const dy = first.top - last.top;
    const widthDelta = last.width - first.width;
    const heightDelta = last.height - first.height;

    const moved = Math.abs(dx) > 1 || Math.abs(dy) > 1;
    const resized = Math.abs(widthDelta) > 4 || Math.abs(heightDelta) > 4;

    if (!moved && !resized) return;

    const running = activeAnimations.get(el);
    if (running) {
      running.cancel();
      activeAnimations.delete(el);
    }

    const isExpanding = widthDelta > 4 || heightDelta > 6;
    const isPriority = priorityId === id;

    let keyframes: Keyframe[];

    if (isExpanding) {
      // Zero-distortion unroll: keep text & rings at natural 1:1 scale while
      // smoothly expanding the rounded card clip from its exact pre-expansion bounds.
      const horizontallyContained =
        first.left >= last.left - 2 && first.right <= last.right + 2;

      const translateX = horizontallyContained ? 0 : dx;
      const leftInset = horizontallyContained ? Math.max(0, first.left - last.left) : 0;
      const rightInset = horizontallyContained
        ? Math.max(0, last.right - first.right)
        : Math.max(0, widthDelta);
      const bottomInset = Math.max(0, heightDelta);

      keyframes = [
        {
          transform: `translate3d(${translateX}px, ${dy}px, 0)`,
          clipPath: `inset(0px ${rightInset}px ${bottomInset}px ${leftInset}px round ${borderRadiusPx}px)`,
        },
        {
          transform: 'translate3d(0px, 0px, 0)',
          clipPath: `inset(0px 0px 0px 0px round ${borderRadiusPx}px)`,
        },
      ];
    } else {
      // Pure GPU translation glide (for pushed/pulled siblings & collapsing cards)
      keyframes = [
        {
          transform: `translate3d(${dx}px, ${dy}px, 0)`,
        },
        {
          transform: 'translate3d(0px, 0px, 0)',
        },
      ];
    }

    const prevZIndex = el.style.zIndex;
    if (isPriority || isExpanding) {
      el.style.zIndex = '15';
    }
    el.style.willChange = isExpanding ? 'transform, clip-path' : 'transform';

    const anim = el.animate(keyframes, {
      duration,
      easing,
      fill: 'none',
    });

    activeAnimations.set(el, anim);

    const cleanup = () => {
      if (activeAnimations.get(el) === anim) {
        activeAnimations.delete(el);
        el.style.willChange = '';
        if (isPriority || isExpanding) {
          el.style.zIndex = prevZIndex;
        }
      }
    };

    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
  });
};
