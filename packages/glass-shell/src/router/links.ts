import {shouldHandleSpaLinkNavigation} from '@duckbug/glass-ui';
import {type MouseEvent as ReactMouseEvent, useCallback, useContext} from 'react';
import {type NavigateOptions, useLocation, useNavigate} from 'react-router';
import {SheetNavigationContext} from './sheetNavigation';

/**
 * Click handler for an element with a real `href` whose route changes through its own setter
 * (`setSearchParams`, a section switch). A plain click goes to `onNavigate`; a click with
 * Cmd/Ctrl/Shift/Alt or the middle button goes to the browser, which opens a new tab.
 */
export const spaLinkClickHandler =
    (onNavigate: () => void) =>
    (event: ReactMouseEvent): void => {
        if (!shouldHandleSpaLinkNavigation(event)) return;
        event.preventDefault();
        onNavigate();
    };

export type SpaLinkOptions = NavigateOptions & {
    /** A side effect of a plain click: close the drawer, dismiss the menu. */
    onNavigate?: () => void;
};

export type SpaLinkProps = {
    href: string;
    onClick: (event: ReactMouseEvent) => void;
};

/**
 * A factory of link props for an app route: a real `href` (so the browser has something to
 * open in a new tab) and a click that routes in place only for a plain primary click. A
 * factory, not props, because menu items are built in a loop.
 */
export const useSpaLinkProps = () => {
    const navigate = useNavigate();
    const inSheet = useContext(SheetNavigationContext);
    return useCallback(
        (to: string, {onNavigate, ...options}: SpaLinkOptions = {}): SpaLinkProps => ({
            href: to,
            onClick: spaLinkClickHandler(() => {
                onNavigate?.();
                navigate(to, inSheet ? inSheet(to, options) : options);
            }),
        }),
        [navigate, inSheet],
    );
};

/** Changes of query parameters: `null` removes the parameter. */
export type SearchParamsUpdate = Record<string, string | null>;

export function buildSearchParamsHref(
    pathname: string,
    search: string | URLSearchParams,
    updates: SearchParamsUpdate,
): string {
    const params = new URLSearchParams(search);
    for (const [key, value] of Object.entries(updates)) {
        if (value === null) params.delete(key);
        else params.set(key, value);
    }
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
}

/**
 * The `href` of the current route with changed query parameters, for items that switch a
 * section through the query: Cmd+click must open the section in a new tab.
 */
export const useSearchParamsHref = () => {
    const {pathname, search} = useLocation();
    return useCallback(
        (updates: SearchParamsUpdate) => buildSearchParamsHref(pathname, search, updates),
        [pathname, search],
    );
};
