import {useCallback, useEffect, useLayoutEffect, useState} from 'react';

export const SIDEBAR_COLLAPSED_STORAGE_KEY = 'dg.shell.sidebarCollapsed';
export const SIDEBAR_WIDTH_STORAGE_KEY = 'dg.shell.sidebarWidth';

/** Expanded navigation + right rail + resize affordance + a usable content canvas. */
export const SIDEBAR_EXPANDED_MIN_WIDTH = 960;
export const SIDEBAR_WIDTH_MIN = 216;
export const SIDEBAR_WIDTH_MAX = 360;
export const SIDEBAR_WIDTH_DEFAULT = 264;

export const readSidebarCollapsed = (storage: Storage | null): boolean =>
    storage?.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === '1';

export const writeSidebarCollapsed = (storage: Storage, collapsed: boolean): void => {
    storage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, collapsed ? '1' : '0');
};

const clampSidebarWidth = (value: number): number =>
    Math.min(SIDEBAR_WIDTH_MAX, Math.max(SIDEBAR_WIDTH_MIN, value));

/** The expanded sidebar width, stored once a resize ends. */
export const useSidebarWidth = (resizing: boolean) => {
    const [width, setWidthState] = useState(() => {
        if (typeof window === 'undefined') return SIDEBAR_WIDTH_DEFAULT;
        try {
            const stored = Number(window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY));
            return Number.isFinite(stored) && stored > 0
                ? clampSidebarWidth(stored)
                : SIDEBAR_WIDTH_DEFAULT;
        } catch {
            return SIDEBAR_WIDTH_DEFAULT;
        }
    });

    useLayoutEffect(() => {
        if (resizing) return;
        try {
            window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(width));
        } catch {
            // Keep the in-memory width when storage is unavailable.
        }
    }, [resizing, width]);

    const setWidth = useCallback((next: number) => setWidthState(clampSidebarWidth(next)), []);
    return [width, setWidth] as const;
};

const isEditable = (target: EventTarget | null) =>
    (target as Element | null)?.nodeType === 1 &&
    Boolean(
        (target as Element).closest(
            'input, textarea, select, [contenteditable=""], [contenteditable="true"]',
        ),
    );

/** Cmd+B (Ctrl+B elsewhere) outside text fields. */
const useToggleShortcut = (enabled: boolean, toggle: () => void) => {
    useEffect(() => {
        if (!enabled) return undefined;
        const onKeyDown = (event: KeyboardEvent) => {
            const mod = /Mac|iP(hone|ad)/.test(navigator.platform) ? event.metaKey : event.ctrlKey;
            if (!mod || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'b') return;
            if (isEditable(event.target)) return;
            event.preventDefault();
            toggle();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [enabled, toggle]);
};

/** The user's collapsed rail, forced below `SIDEBAR_EXPANDED_MIN_WIDTH`. */
export const useDesktopSidebarState = (forceRail: boolean) => {
    const [transitioning, setTransitioning] = useState(false);
    const [userCollapsed, setUserCollapsed] = useState(() =>
        typeof window === 'undefined' ? false : readSidebarCollapsed(window.localStorage),
    );
    const collapsed = forceRail || userCollapsed;
    const toggle = useCallback(() => {
        const next = !collapsed;
        setTransitioning(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        setUserCollapsed(next);
        writeSidebarCollapsed(window.localStorage, next);
    }, [collapsed]);
    useToggleShortcut(!forceRail, toggle);
    return {collapsed, setTransitioning, toggle, transitioning};
};
