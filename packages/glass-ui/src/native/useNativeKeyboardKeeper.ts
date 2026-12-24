import {type RefObject, useEffect} from 'react';
import {isElement} from '../lib/dom/guards';

/**
 * WebKit takes the keyboard from a native field at any tap on the page. While a
 * `useNativeTextArea` field is being edited, a press on the buttons around it is answered here
 * instead of by WebKit's tap, so the keyboard stays. A control marked `data-pointer-press` reads
 * the pointer itself (a hold, a drag): it only needs the tap held back.
 */
export function useNativeKeyboardKeeper(
    containerRef: RefObject<HTMLElement | null>,
    {active, caret}: {active: boolean; caret: () => number | null},
) {
    useEffect(() => {
        const container = containerRef.current;
        if (!container || !active) return undefined;
        let pressed: HTMLButtonElement | null = null;
        const onStart = (event: TouchEvent) => {
            pressed = null;
            if (caret() === null || !isElement(event.target)) return;
            const button = event.target.closest<HTMLButtonElement>('button:not(:disabled)');
            if (!button) return;
            event.preventDefault();
            if (!button.hasAttribute('data-pointer-press')) pressed = button;
        };
        const onEnd = (event: TouchEvent) => {
            const button = pressed;
            const touch = event.changedTouches[0];
            pressed = null;
            if (!button || !touch) return;
            const under = button.ownerDocument.elementFromPoint(touch.clientX, touch.clientY);
            if (under && button.contains(under)) button.click();
        };
        container.addEventListener('touchstart', onStart, {passive: false});
        container.addEventListener('touchend', onEnd);
        return () => {
            container.removeEventListener('touchstart', onStart);
            container.removeEventListener('touchend', onEnd);
        };
    }, [containerRef, active, caret]);
}
