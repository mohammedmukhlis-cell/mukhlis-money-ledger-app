import { useState } from 'react';
import type { TouchEvent } from 'react';

// Zero-dependency swipe hook to avoid React 19 crash issues
export const useSwipe = (input: { onSwipeLeft?: () => void, onSwipeRight?: () => void }) => {
    const [touchStart, setTouchStart] = useState<number | null>(null);
    const [touchEnd, setTouchEnd] = useState<number | null>(null);

    // Minimum distance required for a swipe to register (px)
    const minSwipeDistance = 50;

    const onTouchStart = (e: TouchEvent) => {
        setTouchEnd(null); // Reset touch end
        setTouchStart(e.targetTouches[0].clientX);
    };

    const onTouchMove = (e: TouchEvent) => {
        setTouchEnd(e.targetTouches[0].clientX);
    };

    const onTouchEnd = () => {
        if (!touchStart || !touchEnd) return;

        const distance = touchStart - touchEnd;
        const isLeftSwipe = distance > minSwipeDistance;
        const isRightSwipe = distance < -minSwipeDistance;

        if (isLeftSwipe && input.onSwipeLeft) {
            input.onSwipeLeft();
        }

        if (isRightSwipe && input.onSwipeRight) {
            input.onSwipeRight();
        }
    };

    return {
        onTouchStart,
        onTouchMove,
        onTouchEnd
    };
};
