import {createContext} from 'react';
import type {NavigateOptions} from 'react-router';

/** History state of an entry a sheet opened in place, so closing it returns there. */
export const SHEET_STATE = 'glassSheet';

export const stateWith = (state: unknown, param: string) => ({
    ...(state && typeof state === 'object' ? state : {}),
    [SHEET_STATE]: param,
});

/**
 * Navigation from inside an open sheet that keeps it open (a section switch, a tab of the
 * record) replaces the sheet's entry and keeps its marker, so Close still returns to the page
 * under it in one step. Navigation that leaves the sheet is a plain push.
 */
export const sheetNavigationOptions = (
    param: string,
    href: string,
    options: NavigateOptions = {},
): NavigateOptions => {
    const query = href.includes('?') ? href.slice(href.indexOf('?')).split('#')[0] : '';
    return new URLSearchParams(query).has(param)
        ? {...options, replace: true, state: stateWith(options.state, param)}
        : options;
};

/** The options transform of the sheet a component is drawn in (identity outside a sheet). */
export const SheetNavigationContext = createContext<
    ((href: string, options?: NavigateOptions) => NavigateOptions) | null
>(null);
