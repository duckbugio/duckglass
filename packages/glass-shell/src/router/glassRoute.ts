import type {ComponentType, ReactNode} from 'react';
import type {Params, RouteObject} from 'react-router';
import type {SheetDef} from './sheets';

/** What a route's `title` and `parent` receive: the matched route and the live query. */
export type GlassMatch = {
    params: Params;
    pathname: string;
    searchParams: URLSearchParams;
};

/**
 * `shell`: the full chrome. `standalone`: no chrome at all (sign-in, a public page).
 * `immersive`: a screen that is one long surface of its own (a conversation thread): the header
 * and Back stay on every device, the phone's dock goes, and the page fills the content area and
 * owns its scroll down to the bottom edge (it clears the safe area itself). Child routes inherit
 * it.
 */
export type GlassLayout = 'shell' | 'standalone' | 'immersive';

/**
 * A layer the route renders in instead of replacing the page, which stays mounted under it and
 * keeps its chrome: `settings` shows the route in a compact sheet over the page that opened it
 * (a `SettingsButton`); `detail` in a full sheet over a list that opened one of its records
 * (`SettingsOpenerContext`), the page owning its scroll and setting the header
 * (`LayerHeaderContext`).
 */
export type GlassRouteLayer = 'settings' | 'detail';

export type GlassRouteHandle<SectionId extends string = string> = {
    /**
     * The manifest section this route belongs to; a standalone route may have none. A child
     * route without its own inherits its ancestors'.
     */
    section?: SectionId;
    /** Default (or `undefined` for a match): the section title. */
    title?: (match: GlassMatch) => string | undefined;
    /**
     * A nested route: where Back and the edge swipe go. Without it the route is a root. On a
     * settings-layer route it is also the page a cold link opens the layer over. `null` (or
     * nothing) makes the screen a root for that match: a settings hub whose sections go back to it.
     */
    parent?: (match: GlassMatch) => string | null | undefined;
    /**
     * The parent stands beside this screen on a desktop (a settings hub's section list, a list
     * beside its open record), so Back and the screen's heading are the phone's alone there.
     */
    split?: boolean | ((match: GlassMatch) => boolean);
    /**
     * The page draws its own Back underlay (a light copy of its parent under the swipe), so the
     * shell draws none: two underlays would claim the same native controls of the parent.
     */
    ownsBackUnderlay?: boolean;
    layout?: GlassLayout;
    /**
     * The route opens as a layer over the current page (inherited by child routes). A function
     * decides by the match: a page whose settings are one of its own tabs is a layer for that
     * tab's query alone (`({searchParams}) => searchParams.get('tab') === 'settings' ?
     * 'settings' : undefined`), with `parent` giving the page a cold link opens it over.
     */
    layer?: GlassRouteLayer | ((match: GlassMatch) => GlassRouteLayer | undefined);
    /**
     * Sheets this route accepts, addressed by their query parameter. A child route also accepts
     * its ancestors' sheets.
     */
    sheets?: SheetDef[];
};

/** The one route handle the shell reads, under `handle` of a route object. */
export type GlassHandle = {glass: GlassRouteHandle};

/** Declares a route's place in the shell: `{path, element, handle: glassRoute({...})}`. */
export const glassRoute = <SectionId extends string = string>(
    handle: GlassRouteHandle<SectionId>,
): GlassHandle => ({glass: handle});

export const readGlassHandle = (handle: unknown): GlassRouteHandle | null =>
    handle && typeof handle === 'object' && 'glass' in handle
        ? ((handle as GlassHandle).glass ?? null)
        : null;

/**
 * A route of the app: a plain react-router route object. The shell renders routes with
 * `useRoutes` (the Back underlay renders a parent route away from the URL, a layer renders a
 * route over another), so data-router fields (`lazy`, `loader`, `action`, `errorElement`,
 * `ErrorBoundary`, `shouldRevalidate`, `HydrateFallback`) are not part of the type and
 * `createGlassApp` refuses them. Load code with `React.lazy`, data in the component.
 */
export type GlassRouteObject = {
    path?: string;
    index?: boolean;
    caseSensitive?: boolean;
    id?: string;
    element?: ReactNode;
    Component?: ComponentType | null;
    handle?: GlassHandle;
    children?: GlassRouteObject[];
};

const DATA_ROUTER_FIELDS = [
    'lazy',
    'loader',
    'action',
    'errorElement',
    'ErrorBoundary',
    'shouldRevalidate',
    'hydrateFallbackElement',
    'HydrateFallback',
] as const;

/**
 * The app's routes as react-router route objects, refusing data-router fields: they would load
 * or catch nothing, silently.
 */
export function toRouteObjects(routes: GlassRouteObject[]): RouteObject[] {
    const check = (route: GlassRouteObject, at: string) => {
        const where = route.path ?? (route.index ? `${at} (index)` : at);
        for (const field of DATA_ROUTER_FIELDS) {
            if (field in route)
                throw new Error(
                    `glass-shell: route ${where} sets \`${field}\`; the shell renders plain route objects (use React.lazy and load data in the component)`,
                );
        }
        route.children?.forEach((child) => check(child, `${where}/${child.path ?? ''}`));
    };
    routes.forEach((route) => check(route, route.path ?? '/'));
    return routes as RouteObject[];
}
