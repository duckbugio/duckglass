import {useSyncExternalStore} from 'react';

/** The user's choice; `system` follows the device. */
export type ThemePreference = 'system' | 'light' | 'dark';
/** The theme drawn: a preference resolved against the device. */
export type Theme = 'light' | 'dark';

export type Appearance = {
    theme: ThemePreference;
    /** Liquid Glass materials and native glass controls; off draws solid surfaces. */
    liquidGlass: boolean;
};

const THEME_KEY = 'dg.appearance.theme';
const LIQUID_GLASS_KEY = 'dg.appearance.liquidGlass';
const THEME_CLASSES = ['dg-root_theme_light', 'dg-root_theme_dark'];

const isThemePreference = (value: unknown): value is ThemePreference =>
    value === 'system' || value === 'light' || value === 'dark';

const read = (key: string): string | null => {
    try {
        return typeof window === 'undefined' ? null : window.localStorage.getItem(key);
    } catch {
        return null;
    }
};

const write = (key: string, value: string) => {
    try {
        window.localStorage.setItem(key, value);
    } catch {
        // Keep the in-memory preference when storage is unavailable.
    }
};

const initial = (): Appearance => {
    const theme = read(THEME_KEY);
    return {
        theme: isThemePreference(theme) ? theme : 'system',
        liquidGlass: read(LIQUID_GLASS_KEY) !== '0',
    };
};

let state: Appearance = initial();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

/** The current appearance. */
export const getAppearance = (): Appearance => state;

/** Called after the appearance or the device scheme changes. */
export function subscribeAppearance(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/** Sets the theme preference and stores it. */
export function setTheme(theme: ThemePreference): void {
    if (state.theme === theme) return;
    state = {...state, theme};
    write(THEME_KEY, theme);
    emit();
}

/** Turns Liquid Glass materials on or off and stores the choice. */
export function setLiquidGlass(enabled: boolean): void {
    if (state.liquidGlass === enabled) return;
    state = {...state, liquidGlass: enabled};
    write(LIQUID_GLASS_KEY, enabled ? '1' : '0');
    emit();
}

const darkQuery = () =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

/** The device's colour scheme. */
export const getSystemTheme = (): Theme => (darkQuery()?.matches ? 'dark' : 'light');

/** A preference resolved against the device. */
export const resolveTheme = (theme: ThemePreference = state.theme): Theme =>
    theme === 'system' ? getSystemTheme() : theme;

function subscribeSystemTheme(listener: () => void): () => void {
    const query = darkQuery();
    if (!query || typeof query.addEventListener !== 'function') return () => {};
    query.addEventListener('change', listener);
    return () => query.removeEventListener('change', listener);
}

/** The appearance, re-rendered on change. */
export const useAppearance = (): Appearance =>
    useSyncExternalStore(subscribeAppearance, getAppearance, getAppearance);

/** Whether Liquid Glass materials are on. */
export const useLiquidGlass = (): boolean =>
    useSyncExternalStore(
        subscribeAppearance,
        () => state.liquidGlass,
        () => state.liquidGlass,
    );

/** The theme drawn now, following the device under `system`. */
export function useResolvedTheme(): Theme {
    const preference = useAppearance().theme;
    const system = useSyncExternalStore<Theme>(subscribeSystemTheme, getSystemTheme, () => 'light');
    return preference === 'system' ? system : preference;
}

/**
 * Puts the kit's root and theme classes on `<html>` and `<body>` (`dg-root`,
 * `dg-root_theme_light|dark`); native sheet documents copy them. Returns the theme applied.
 */
export function applyTheme(theme: Theme, doc: Document = document): Theme {
    for (const element of [doc.documentElement, doc.body]) {
        if (!element) continue;
        element.classList.add('dg-root');
        element.classList.remove(...THEME_CLASSES);
        element.classList.add(`dg-root_theme_${theme}`);
    }
    const {style} = doc.documentElement;
    style.colorScheme = theme;
    return theme;
}
