import { useEffect, useRef } from 'react';

const SPARK_COLORS = [
  '#7c3aed', // vivid violet-600
  '#ec4899', // vibrant pink-500
  '#f59e0b', // bright amber-500
  '#d946ef', // bright fuchsia-500
  '#f43f5e', // crisp rose-500
  '#8b5cf6', // bright violet-500
];

const DESKTOP_RAY_COUNT = 6;
const DESKTOP_DOT_COUNT = 4;
const TOUCH_RAY_COUNT = 4;
const MAX_DESKTOP_BURSTS = 10;
const MAX_TOUCH_BURSTS = 3;
const TAP_MAX_MOVE_SQ = 12 * 12; // 12px tolerance distinguishes taps from scrolls
const TAP_MAX_DURATION_MS = 360;

/**
 * Ultra-lightweight, GPU-composited global click & tap spark effect.
 * - Desktop (mouse): full glowing burst immediately on `pointerdown`.
 * - Mobile & iPad (touch): zero-cost on `pointerdown` so scrolling never drops a frame;
 *   spawns a compact, shadow-free Lite spark on `pointerup` only for genuine taps.
 */
export function ClickSparkEffect() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let activeTouch: { id: number; x: number; y: number; time: number } | null = null;

    const spawnBurst = (clientX: number, clientY: number, lite: boolean) => {
      const maxBursts = lite ? MAX_TOUCH_BURSTS : MAX_DESKTOP_BURSTS;
      while (container.childElementCount >= maxBursts) {
        container.firstElementChild?.remove();
      }

      const burst = document.createElement('div');
      burst.className = lite ? 'click-spark-burst click-spark-burst--lite' : 'click-spark-burst';
      burst.style.transform = `translate3d(${clientX}px, ${clientY}px, 0)`;

      const fragment = document.createDocumentFragment();

      // Expanding ring (no box-shadow in lite mode for mobile GPU speed)
      const ring = document.createElement('span');
      ring.className = 'click-spark-ring';
      fragment.appendChild(ring);

      const baseAngleDeg = Math.random() * 60;
      const rayCount = lite ? TOUCH_RAY_COUNT : DESKTOP_RAY_COUNT;

      // Radiating spark rays
      for (let i = 0; i < rayCount; i++) {
        const ray = document.createElement('span');
        ray.className = 'click-spark-ray';
        const deg = baseAngleDeg + (i * 360) / rayCount + (Math.random() - 0.5) * 14;
        const color = SPARK_COLORS[i % SPARK_COLORS.length];

        ray.style.setProperty('--rot', `${deg.toFixed(1)}deg`);
        ray.style.backgroundColor = color;
        if (!lite) {
          ray.style.boxShadow = `0 0 8px ${color}`;
        }
        fragment.appendChild(ray);
      }

      // Sparkling jewel dots (Desktop full mode only)
      if (!lite) {
        for (let i = 0; i < DESKTOP_DOT_COUNT; i++) {
          const dot = document.createElement('span');
          dot.className = i % 2 === 0 ? 'click-spark-dot click-spark-diamond' : 'click-spark-dot';

          const angleRad =
            ((baseAngleDeg + 30 + (i * 360) / DESKTOP_DOT_COUNT + (Math.random() - 0.5) * 18) *
              Math.PI) /
            180;
          const distance = 26 + Math.random() * 14;
          const tx = Math.cos(angleRad) * distance;
          const ty = Math.sin(angleRad) * distance;
          const size = i % 2 === 0 ? 7 : 6;
          const color = SPARK_COLORS[(i + 2) % SPARK_COLORS.length];

          dot.style.setProperty('--tx', `${tx.toFixed(1)}px`);
          dot.style.setProperty('--ty', `${ty.toFixed(1)}px`);
          dot.style.setProperty('--rot', `${(Math.random() * 90).toFixed(0)}deg`);
          dot.style.width = `${size}px`;
          dot.style.height = `${size}px`;
          dot.style.backgroundColor = color;
          dot.style.boxShadow = `0 0 9px ${color}`;

          fragment.appendChild(dot);
        }
      }

      burst.appendChild(fragment);
      container.appendChild(burst);

      window.setTimeout(() => {
        burst.remove();
      }, lite ? 360 : 580);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (reducedMotionQuery.matches) return;

      if (e.pointerType === 'touch') {
        // Record coordinates only — zero DOM/GPU allocation so scroll gestures stay 60fps
        activeTouch = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          time: performance.now(),
        };
        return;
      }

      // Mouse / Stylus: ignore right-click on mouse
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      spawnBurst(e.clientX, e.clientY, e.pointerType === 'pen');
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || !activeTouch || activeTouch.id !== e.pointerId) return;

      const dx = e.clientX - activeTouch.x;
      const dy = e.clientY - activeTouch.y;
      const dt = performance.now() - activeTouch.time;
      activeTouch = null;

      if (reducedMotionQuery.matches) return;
      if (dx * dx + dy * dy <= TAP_MAX_MOVE_SQ && dt <= TAP_MAX_DURATION_MS) {
        spawnBurst(e.clientX, e.clientY, true);
      }
    };

    const handlePointerCancel = (e: PointerEvent) => {
      if (activeTouch && activeTouch.id === e.pointerId) {
        activeTouch = null;
      }
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerCancel, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, []);

  return <div ref={containerRef} className="click-spark-root" aria-hidden="true" />;
}

export default ClickSparkEffect;
