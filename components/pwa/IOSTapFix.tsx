'use client';

import { useEffect } from 'react';

const MOVE_THRESHOLD = 18;
const SCROLL_THRESHOLD = 6;
const MAX_TAP_DURATION = 500;
const RESCUE_DELAY_MS = 85;
const GHOST_GUARD_MS = 400;
const INTERACTIVE_SELECTOR = 'button, a[href], [role="button"], summary';
const NATIVE_FORM_SELECTOR = 'input, select, textarea, option, label, [contenteditable="true"]';

interface ActiveTouch {
  id: number;
  startX: number;
  startY: number;
  startScrollX: number;
  startScrollY: number;
  startTime: number;
  target: HTMLElement;
  moved: boolean;
}

/**
 * Global click-rescue for iOS Home Screen Standalone PWAs (WKWebView / Web.app).
 * On iOS 18+ standalone mode, gesture recognizers occasionally swallow synthesized
 * `click` events even though `touchstart` and `touchend` fire cleanly.
 *
 * Keeps all touch/scroll listeners passive (preserving 120Hz scrolling), leaves
 * native form controls untouched, rescues only stationary single-finger taps whose
 * native `click` failed to fire within 85ms, and suppresses late ghost clicks.
 */
export default function IOSTapFix() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('ontouchstart' in window || navigator.maxTouchPoints > 0)) return;

    let activeTouch: ActiveTouch | null = null;
    let pendingTimer: number | null = null;
    let isDispatchingRescue = false;
    let lastRescuedEl: HTMLElement | null = null;
    let lastRescuedAt = 0;

    const clearPending = () => {
      if (pendingTimer !== null) {
        window.clearTimeout(pendingTimer);
        pendingTimer = null;
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        activeTouch = null;
        return;
      }

      const rawTarget = e.target;
      if (!(rawTarget instanceof Element)) {
        activeTouch = null;
        return;
      }

      if (rawTarget.closest(NATIVE_FORM_SELECTOR)) {
        activeTouch = null;
        return;
      }

      const interactive = rawTarget.closest(INTERACTIVE_SELECTOR) as HTMLElement | null;
      if (!interactive) {
        activeTouch = null;
        return;
      }

      if (
        (interactive instanceof HTMLButtonElement && interactive.disabled) ||
        interactive.getAttribute('aria-disabled') === 'true'
      ) {
        activeTouch = null;
        return;
      }

      const touch = e.touches[0];
      activeTouch = {
        id: touch.identifier,
        startX: touch.clientX,
        startY: touch.clientY,
        startScrollX: window.scrollX,
        startScrollY: window.scrollY,
        startTime: Date.now(),
        target: interactive,
        moved: false,
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!activeTouch) return;
      for (let i = 0; i < e.touches.length; i++) {
        const touch = e.touches[i];
        if (touch.identifier === activeTouch.id) {
          if (Math.hypot(touch.clientX - activeTouch.startX, touch.clientY - activeTouch.startY) > MOVE_THRESHOLD) {
            activeTouch.moved = true;
          }
          break;
        }
      }
    };

    const handleScroll = (e: Event) => {
      if (!activeTouch) return;
      if (
        Math.abs(window.scrollY - activeTouch.startScrollY) > SCROLL_THRESHOLD ||
        Math.abs(window.scrollX - activeTouch.startScrollX) > SCROLL_THRESHOLD
      ) {
        activeTouch.moved = true;
        return;
      }

      if (
        e.target instanceof HTMLElement &&
        e.target !== document.documentElement &&
        e.target !== document.body
      ) {
        activeTouch.moved = true;
      }
    };

    const handleTouchCancel = () => {
      activeTouch = null;
      clearPending();
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const tap = activeTouch;
      activeTouch = null;

      if (!tap || tap.moved || e.touches.length > 0) return;

      let endTouch: Touch | null = null;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === tap.id) {
          endTouch = e.changedTouches[i];
          break;
        }
      }
      if (!endTouch) return;

      if (Date.now() - tap.startTime > MAX_TAP_DURATION) return;
      if (Math.hypot(endTouch.clientX - tap.startX, endTouch.clientY - tap.startY) > MOVE_THRESHOLD) return;
      if (
        Math.abs(window.scrollY - tap.startScrollY) > SCROLL_THRESHOLD ||
        Math.abs(window.scrollX - tap.startScrollX) > SCROLL_THRESHOLD
      ) {
        return;
      }

      const endEl = document.elementFromPoint(endTouch.clientX, endTouch.clientY);
      if (endEl && !tap.target.contains(endEl) && !endEl.contains(tap.target)) {
        return;
      }

      clearPending();
      const targetEl = tap.target;
      pendingTimer = window.setTimeout(() => {
        pendingTimer = null;
        if (!targetEl.isConnected) return;
        if (targetEl instanceof HTMLButtonElement && targetEl.disabled) return;
        if (targetEl.getAttribute('aria-disabled') === 'true') return;
        if (targetEl.getClientRects().length === 0) return;

        lastRescuedEl = targetEl;
        lastRescuedAt = Date.now();
        isDispatchingRescue = true;
        try {
          targetEl.click();
        } finally {
          isDispatchingRescue = false;
        }
      }, RESCUE_DELAY_MS);
    };

    const handleClickCapture = (e: MouseEvent) => {
      if (isDispatchingRescue) return;

      clearPending();

      if (lastRescuedEl && Date.now() - lastRescuedAt < GHOST_GUARD_MS) {
        const target = e.target;
        if (
          target instanceof Node &&
          (lastRescuedEl === target || lastRescuedEl.contains(target) || target.contains(lastRescuedEl))
        ) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };

    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('touchmove', handleTouchMove, { passive: true });
    document.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    document.addEventListener('touchcancel', handleTouchCancel, { passive: true });
    document.addEventListener('touchend', handleTouchEnd, { passive: true });
    document.addEventListener('click', handleClickCapture, { capture: true });

    return () => {
      clearPending();
      document.removeEventListener('touchstart', handleTouchStart);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('scroll', handleScroll, { capture: true });
      document.removeEventListener('touchcancel', handleTouchCancel);
      document.removeEventListener('touchend', handleTouchEnd);
      document.removeEventListener('click', handleClickCapture, { capture: true });
    };
  }, []);

  return null;
}
