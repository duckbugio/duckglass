import {useEffect, useState} from 'react';

/**
 * Returns a debounced copy of `value` that only updates after `delayMs` ms of stability.
 *
 * Useful for free-form text inputs (search/filter) where each keystroke would otherwise
 * trigger a network request. Pair with a controlled component:
 *
 *   const [text, setText] = useState(externalValue);
 *   useEffect(() => setText(externalValue), [externalValue]); // sync from URL/state
 *   const debounced = useDebouncedValue(text, 300);
 *   useEffect(() => onCommit(debounced), [debounced]);
 *
 * Notes:
 * - The first render returns the initial `value` immediately (no extra delay).
 * - Updating `delayMs` resets the pending timer.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        if (delayMs <= 0) {
            setDebounced(value);
            return undefined;
        }
        const handle = window.setTimeout(() => setDebounced(value), delayMs);
        return () => window.clearTimeout(handle);
    }, [value, delayMs]);

    return debounced;
}
