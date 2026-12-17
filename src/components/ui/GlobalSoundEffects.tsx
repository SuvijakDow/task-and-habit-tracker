import { useEffect } from 'react';
import {
  markAudioNeedsWarmup,
  resolveAutoInteractiveSound,
  triggerAutoInteractiveSound,
  warmUpAudioContext,
} from '@/utils/audio';

/**
 * Zero-latency global audio manager:
 * 1. Pre-warms AudioContext + mobile speaker DAC on `pointerdown` (~60-100ms BEFORE `click`),
 *    and re-warms automatically after returning from background/lock screen.
 * 2. Fires pure tabs/switches/dropdowns/accordions IMMEDIATELY in `click` CAPTURE phase
 *    (before React renders heavy modals or page transitions).
 * 3. Fires generic buttons SYNCHRONOUSLY in `click` BUBBLE phase right after React's `onClick`
 *    (zero `setTimeout` paint delay!), with a zero-throttle `MessageChannel` fallback only
 *    when a modal calls `e.stopPropagation()`.
 */
export function GlobalSoundEffects() {
  useEffect(() => {
    let pendingClickSound: { event: MouseEvent; kind: 'tap' | 'switch' } | null = null;

    // Zero-clamp fallback scheduler for modals that call e.stopPropagation()
    const channel = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
    const flushPending = () => {
      if (!pendingClickSound) return;
      const { kind } = pendingClickSound;
      pendingClickSound = null;
      triggerAutoInteractiveSound(kind);
    };
    if (channel) {
      channel.port1.onmessage = flushPending;
    }

    const handleWarmup = () => {
      warmUpAudioContext();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        markAudioNeedsWarmup();
      }
    };

    const handleClickCapture = (e: MouseEvent) => {
      if (e.button !== 0) return;
      warmUpAudioContext();

      const resolved = resolveAutoInteractiveSound(e.target);
      if (!resolved) return;

      // Tabs, switches, dropdowns, accordions, links: play BEFORE React renders!
      if (resolved.immediate) {
        triggerAutoInteractiveSound(resolved.kind);
        return;
      }

      // Generic buttons: wait synchronously for React's onClick to check semantic sounds
      pendingClickSound = { event: e, kind: resolved.kind };
      if (channel) {
        channel.port2.postMessage(null);
      } else {
        window.setTimeout(flushPending, 0);
      }
    };

    const handleClickBubble = (e: MouseEvent) => {
      if (pendingClickSound && pendingClickSound.event === e) {
        flushPending();
      }
    };

    window.addEventListener('pointerdown', handleWarmup, { capture: true, passive: true });
    window.addEventListener('keydown', handleWarmup, { capture: true, passive: true });
    window.addEventListener('click', handleClickCapture, { capture: true });
    window.addEventListener('click', handleClickBubble, { capture: false });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pointerdown', handleWarmup, { capture: true });
      window.removeEventListener('keydown', handleWarmup, { capture: true });
      window.removeEventListener('click', handleClickCapture, { capture: true });
      window.removeEventListener('click', handleClickBubble, { capture: false });
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (channel) {
        channel.port1.onmessage = null;
        channel.port1.close();
        channel.port2.close();
      }
    };
  }, []);

  return null;
}

export default GlobalSoundEffects;
