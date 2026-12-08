import {useCallback, useState} from 'react';

export const RAIL_WIDTH_MIN = 240;
export const RAIL_WIDTH_MAX = 400;
export const RAIL_WIDTH_DEFAULT = 264;

const clampRailWidth = (value: number): number =>
    Math.min(RAIL_WIDTH_MAX, Math.max(RAIL_WIDTH_MIN, value));

/**
 * The width of a page's side rail, kept per page under the app's `storageKey` (each page its
 * own key, so one page's width never leaks into another's).
 */
export const useRailWidth = (storageKey: string) => {
    const [width, setWidthState] = useState(() => {
        if (typeof window === 'undefined') return RAIL_WIDTH_DEFAULT;
        const stored = Number(window.localStorage.getItem(storageKey));
        return Number.isFinite(stored) && stored > 0 ? clampRailWidth(stored) : RAIL_WIDTH_DEFAULT;
    });

    const setWidth = useCallback(
        (nextWidth: number) => {
            const clampedWidth = clampRailWidth(nextWidth);
            setWidthState(clampedWidth);
            window.localStorage.setItem(storageKey, String(clampedWidth));
        },
        [storageKey],
    );

    return [width, setWidth] as const;
};
