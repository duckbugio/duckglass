import {type Location, type RouteObject, matchPath, matchRoutes, parsePath} from 'react-router';
import {
    type GlassLayout,
    type GlassMatch,
    type GlassRouteHandle,
    readGlassHandle,
} from '../router/glassRoute';
import type {SheetDef} from '../router/sheets';
import type {GlassManifest, SectionDef} from './types';

/** The id the account entry takes among the sections (dock tab, active highlight). */
export const ACCOUNT_ID = 'account';

/** The last tab of a fixed dock (`manifest.dock`) and its page: every section that is no tab. */
export const MORE_ID = 'dg-more';
export const MORE_PATH = '/more';

type Place = Pick<Location, 'pathname' | 'search'>;

const trimSlash = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path);

/** Whether `path` is `root` or a route below it; `root` may be a pattern (`/orgs/:orgId`). */
export const isUnder = (pathname: string, root: string) => {
    const path = trimSlash(pathname);
    const base = trimSlash(root.split(/[?#]/)[0]);
    if (base.includes('/:')) return matchPath({path: base, end: false}, path) !== null;
    return path === base || path.startsWith(base === '/' ? '/' : `${base}/`);
};

/** The section a location belongs to by its own `match`, else by its path. */
export const isSectionActive = (section: SectionDef, location: Place) =>
    section.match ? section.match(location) : isUnder(location.pathname, section.path);

export const findSection = (manifest: GlassManifest, id: string | undefined) =>
    id ? manifest.sections.find((section) => section.id === id) : undefined;

/** Everything the chrome derives from one location; written nowhere else. */
export type Screen = {
    section: SectionDef | undefined;
    /** The active navigation entry: a section id, `ACCOUNT_ID`, `MORE_ID`, or null. */
    activeId: string | null;
    handle: GlassRouteHandle | null;
    match: GlassMatch;
    title: string;
    /** Where Back goes; null on a root. */
    backHref: string | null;
    root: boolean;
    /** The parent shows beside the screen on a desktop: no Back or heading there. */
    split: boolean;
    /** The page draws its own Back underlay; the shell draws none. */
    ownsBackUnderlay: boolean;
    layout: GlassLayout;
    /** The sheets this screen accepts: its route's and its ancestors'. */
    sheets: SheetDef[];
};

const placeOf = (location: Partial<Place> | string): Place => {
    const {pathname = '/', search = ''} =
        typeof location === 'string' ? parsePath(location) : location;
    return {pathname, search};
};

/**
 * Merges the handles of a match chain, root first: the deepest route's own fields win;
 * `section`, `layout` and `layer` fall back to the nearest ancestor's; `sheets` collect every
 * ancestor's. `title`, `parent`, `split` and `ownsBackUnderlay` are the deepest
 * route's alone.
 */
/** The deepest layer a match has: a route whose `layer` gives none for it falls back to its ancestors'. */
function mergeLayers(handles: GlassRouteHandle[]): GlassRouteHandle['layer'] {
    const layers = handles.flatMap(({layer}) => (layer === undefined ? [] : [layer]));
    if (layers.every((layer) => typeof layer !== 'function')) return layers.at(-1);
    return (match) => {
        for (const layer of layers.toReversed()) {
            const value = typeof layer === 'function' ? layer(match) : layer;
            if (value !== undefined) return value;
        }
        return undefined;
    };
}

function mergeHandles(handles: GlassRouteHandle[]): GlassRouteHandle {
    const own = handles.at(-1) as GlassRouteHandle;
    const sheets = handles.flatMap((handle) => handle.sheets ?? []);
    return {
        ...own,
        section: handles.findLast((handle) => handle.section !== undefined)?.section,
        layout: handles.findLast((handle) => handle.layout !== undefined)?.layout,
        layer: mergeLayers(handles),
        ...(sheets.length ? {sheets} : {}),
    };
}

/**
 * The deepest matched route with a `glassRoute` handle, its match, and the handle merged with
 * its ancestors' (`mergeHandles`).
 */
export function matchGlassRoute(routes: RouteObject[], location: Partial<Place> | string) {
    const place = placeOf(location);
    const matches = matchRoutes(routes, place) ?? [];
    const searchParams = new URLSearchParams(place.search);
    for (let index = matches.length - 1; index >= 0; index -= 1) {
        if (readGlassHandle(matches[index].route.handle)) {
            const handles = matches
                .slice(0, index + 1)
                .flatMap(({route}) => readGlassHandle(route.handle) ?? []);
            const {params, pathname} = matches[index];
            return {handle: mergeHandles(handles), match: {params, pathname, searchParams}};
        }
    }
    const last = matches.at(-1);
    return {
        handle: null,
        match: {
            params: last?.params ?? {},
            pathname: last?.pathname ?? place.pathname,
            searchParams,
        },
    };
}

/** The account's own routes name `ACCOUNT_ID` as their section, or simply live under its path. */
function accountOf(
    manifest: GlassManifest,
    handle: GlassRouteHandle | null,
    declared: SectionDef | undefined,
    pathname: string,
) {
    const {account} = manifest;
    if (!account || declared) return undefined;
    return handle?.section === ACCOUNT_ID || isUnder(pathname, account.path) ? account : undefined;
}

function sectionOf(manifest: GlassManifest, place: Place, account: boolean) {
    if (account) return undefined;
    const active = manifest.sections.find((item) => isSectionActive(item, place));
    if (active) return active;
    return place.pathname === '/' ? findSection(manifest, manifest.home) : undefined;
}

/** The sheets a route accepts, each parameter once. */
function sheetsOf(handle: GlassRouteHandle | null) {
    const sheets = handle?.sheets ?? [];
    return sheets.filter(
        (sheet, index) => sheets.findIndex(({param}) => param === sheet.param) === index,
    );
}

/** The route's title, else its section's or the account's, else the app's name. */
function titleOf(
    manifest: GlassManifest,
    handle: GlassRouteHandle | null,
    match: GlassMatch,
    owner: {title: () => string} | undefined,
) {
    return handle?.title?.(match) ?? owner?.title() ?? manifest.app.name;
}

/** Whether the route stands beside its parent on a desktop (`split`, a flag or per match). */
function isSplit(handle: GlassRouteHandle | null, match: GlassMatch) {
    return typeof handle?.split === 'function' ? handle.split(match) : Boolean(handle?.split);
}

function activeIdOf(
    manifest: GlassManifest,
    pathname: string,
    section: SectionDef | undefined,
    account: boolean,
) {
    if (section) return section.id;
    if (account) return ACCOUNT_ID;
    return manifest.dock && isUnder(pathname, MORE_PATH) ? MORE_ID : null;
}

/** Resolves a location against the manifest and the routes: section, title, Back, sheets. */
export function resolveScreen(
    manifest: GlassManifest,
    routes: RouteObject[],
    location: Partial<Place> | string,
): Screen {
    const place = placeOf(location);
    const {handle, match} = matchGlassRoute(routes, place);
    const declared = findSection(manifest, handle?.section);
    const account = accountOf(manifest, handle, declared, place.pathname);
    const section = declared ?? sectionOf(manifest, place, Boolean(account));
    const backHref = handle?.parent?.(match) ?? null;
    const title = titleOf(manifest, handle, match, section ?? account);
    return {
        section,
        activeId: activeIdOf(manifest, place.pathname, section, Boolean(account)),
        handle,
        match,
        title,
        backHref,
        root: backHref === null,
        split: isSplit(handle, match),
        ownsBackUnderlay: Boolean(handle?.ownsBackUnderlay),
        layout: handle?.layout ?? 'shell',
        sheets: sheetsOf(handle),
    };
}
