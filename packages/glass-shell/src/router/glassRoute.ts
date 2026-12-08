import type {Params} from 'react-router';
import type {SheetDef} from './sheets';

/** What a route's `title` and `parent` receive: the matched route and the live query. */
export type GlassMatch = {
    params: Params;
    pathname: string;
    searchParams: URLSearchParams;
};

/**
 * `shell`: the full chrome. `standalone`: no chrome at all (sign-in, a public page).
 * `immersive`: header without dock or Back underlay (a conversation thread).
 */
export type GlassLayout = 'shell' | 'standalone' | 'immersive';

export type GlassRouteHandle = {
    /** The manifest section this route belongs to; a standalone route may have none. */
    section?: string;
    /** Default: the section title. */
    title?: (match: GlassMatch) => string;
    /** A nested route: where Back and the edge swipe go. Without it the route is a root. */
    parent?: (match: GlassMatch) => string;
    layout?: GlassLayout;
    /** Sheets this route accepts, addressed by their query parameter. */
    sheets?: SheetDef[];
};

/** The one route handle the shell reads, under `handle` of a react-router route object. */
export type GlassHandle = {glass: GlassRouteHandle};

/** Declares a route's place in the shell: `{path, element, handle: glassRoute({...})}`. */
export const glassRoute = (handle: GlassRouteHandle): GlassHandle => ({glass: handle});

export const readGlassHandle = (handle: unknown): GlassRouteHandle | null =>
    handle && typeof handle === 'object' && 'glass' in handle
        ? ((handle as GlassHandle).glass ?? null)
        : null;
