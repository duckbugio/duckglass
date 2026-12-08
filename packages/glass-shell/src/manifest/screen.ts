import {type Location, type RouteObject, matchRoutes, parsePath} from 'react-router';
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

type Place = Pick<Location, 'pathname' | 'search'>;

const trimSlash = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path);

/** Whether `path` is `root` or a route below it. */
export const isUnder = (pathname: string, root: string) => {
    const path = trimSlash(pathname);
    const base = trimSlash(root.split(/[?#]/)[0]);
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
    /** The active navigation entry: a section id, `ACCOUNT_ID`, or null. */
    activeId: string | null;
    handle: GlassRouteHandle | null;
    match: GlassMatch;
    title: string;
    /** Where Back goes; null on a root. */
    backHref: string | null;
    root: boolean;
    layout: GlassLayout;
    /** The sheets this screen accepts: the route's and its section's settings. */
    sheets: SheetDef[];
};

const placeOf = (location: Partial<Place> | string): Place => {
    const {pathname = '/', search = ''} =
        typeof location === 'string' ? parsePath(location) : location;
    return {pathname, search};
};

/** The deepest matched route with a `glassRoute` handle, and its match. */
export function matchGlassRoute(routes: RouteObject[], location: Partial<Place> | string) {
    const place = placeOf(location);
    const matches = matchRoutes(routes, place) ?? [];
    const searchParams = new URLSearchParams(place.search);
    for (let index = matches.length - 1; index >= 0; index -= 1) {
        const handle = readGlassHandle(matches[index].route.handle);
        if (handle) {
            const {params, pathname} = matches[index];
            return {handle, match: {params, pathname, searchParams}};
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

/** A route's sheets and its section's settings sheet, each parameter once. */
function sheetsOf(handle: GlassRouteHandle | null, section: SectionDef | undefined) {
    const sheets = [...(handle?.sheets ?? []), ...(section?.settings ? [section.settings] : [])];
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
        activeId: section?.id ?? (account ? ACCOUNT_ID : null),
        handle,
        match,
        title,
        backHref,
        root: backHref === null,
        layout: handle?.layout ?? 'shell',
        sheets: sheetsOf(handle, section),
    };
}
