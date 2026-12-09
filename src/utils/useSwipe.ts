import { useRef, useState } from 'react';
import type { TouchEvent } from 'react';

// Zero-dependency swipe hook that skips elements marked data-no-swipe
export const useSwipe = (input: { onSwipeLeft?: () => void; onSwipeRight?: () => void }) => {
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null);
  const [touchEnd, setTouchEnd] = useState<{ x: number; y: number } | null>(null);
  const ignoredRef = useRef(false);

  const minSwipeDistance = 55;

  const onTouchStart = (e: TouchEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-no-swipe]')) {
      ignoredRef.current = true;
      return;
    }
    ignoredRef.current = false;
    setTouchEnd(null);
    setTouchStart({
      x: e.targetTouches[0].clientX,
      y: e.targetTouches[0].clientY,
    });
  };

  const onTouchMove = (e: TouchEvent) => {
    if (ignoredRef.current) return;
    setTouchEnd({
      x: e.targetTouches[0].clientX,
      y: e.targetTouches[0].clientY,
    });
  };

  const onTouchEnd = () => {
    if (ignoredRef.current || !touchStart || !touchEnd) return;

    const dx = touchStart.x - touchEnd.x;
    const dy = touchStart.y - touchEnd.y;
    // Ignore diagonal/vertical scrolls
    if (Math.abs(dx) < Math.abs(dy) * 1.25) return;

    if (dx > minSwipeDistance && input.onSwipeLeft) {
      input.onSwipeLeft();
    } else if (dx < -minSwipeDistance && input.onSwipeRight) {
      input.onSwipeRight();
    }
  };

  return {
    onTouchStart,
    onTouchMove,
    onTouchEnd,
  };
};
