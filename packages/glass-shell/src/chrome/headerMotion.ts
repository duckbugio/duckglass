import {useLocation} from 'react-router';

export type HeaderMotion = 'push' | 'pop' | undefined;

/** The path the app last showed, and how each location's header title arrived on it. */
let shownPath: string | undefined;
let shownKey: string | undefined;
const motions = new Map<string, HeaderMotion>();
const REMEMBERED = 64;

/** Whether `next` lies under `previous`, as a pushed child does (`/account` → `/account/contacts`). */
function isUnder(next: string, previous: string) {
    const base = previous.endsWith('/') ? previous : `${previous}/`;
    return next.startsWith(base);
}

/**
 * Decides, on each arrival at a location the app really shows, how its header title arrives: from the trailing
 * edge for a child pushed over its parent, from the leading edge for the parent on Back, in place
 * for anything else (a tab, a replace). The shell calls it with the real location; a screen drawn
 * under another for Back reads the decision without making one.
 */
export function useDecideHeaderMotion() {
    const {key, pathname} = useLocation();
    // Each arrival decides anew: Back returns to a location already decided once, as a push.
    if (key === shownKey) return;
    shownKey = key;
    let motion: HeaderMotion;
    if (shownPath && shownPath !== pathname) {
        if (isUnder(pathname, shownPath)) motion = 'push';
        else if (isUnder(shownPath, pathname)) motion = 'pop';
    }
    motions.delete(key);
    motions.set(key, motion);
    if (motions.size > REMEMBERED) motions.delete(motions.keys().next().value as string);
    shownPath = pathname;
}

/** How the header title of the current location arrived; see `useDecideHeaderMotion`. */
export function useHeaderMotion(): HeaderMotion {
    return motions.get(useLocation().key);
}
