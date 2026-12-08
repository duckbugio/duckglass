import {useEffect, useRef} from 'react';

const isFindShortcut = (event: KeyboardEvent) =>
    (event.code === 'KeyF' || event.key.toLowerCase() === 'f') &&
    (event.metaKey || event.ctrlKey) &&
    !event.altKey &&
    !event.shiftKey;

export const useFindShortcut = (enabled: boolean, onRequestFocus?: () => void) => {
    const ref = useRef<HTMLLabelElement>(null);
    useEffect(() => {
        if (!enabled) return undefined;
        const onKeyDown = (event: KeyboardEvent) => {
            if (!isFindShortcut(event)) return;
            if (event.defaultPrevented || event.isComposing) return;
            const input = ref.current?.querySelector('input');
            if (!input || input.disabled || !ref.current?.getClientRects().length) return;
            const modal = document.querySelector('[aria-modal="true"], dialog[open]');
            if (modal && !modal.contains(input)) return;
            event.preventDefault();
            if (onRequestFocus) onRequestFocus();
            else {
                input.focus();
                input.select();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [enabled, onRequestFocus]);
    return ref;
};
