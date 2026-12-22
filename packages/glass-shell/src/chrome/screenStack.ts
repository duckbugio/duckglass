import {nativeGlassScope} from '@duckbugio/glass-ui/page';
import {NavigationType, type Path, parsePath} from 'react-router';

export type ScrollMark = {main: number; viewport: number};

type Entry = {key: string; screen: string};

const marks = new Map<string, ScrollMark>();

/** The screens this window went through, and the one on top now. */
let entries: Entry[] = [];
let top = -1;

export const scrollMark = (key: string) => marks.get(key);
export const setScrollMark = (key: string, mark: ScrollMark) => marks.set(key, mark);

/**
 * Notes the screen a navigation put on top; a step to an unknown entry starts the stack anew.
 * Noting the same entry again changes nothing, so a repeated render is harmless.
 */
export function noteScreen(location: Path & {key: string}, navigation: NavigationType) {
    const entry = {key: location.key, screen: nativeGlassScope(location)};
    const known = entries.findIndex(({key}) => key === entry.key);
    if (known >= 0) top = known;
    else if (navigation === NavigationType.Pop) {
        entries = [entry];
        top = 0;
    } else {
        const kept = navigation === NavigationType.Push ? top + 1 : Math.max(top, 0);
        entries = [...entries.slice(0, kept), entry];
        top = kept;
    }
}

/** The entry right behind the current one, when it is the screen `href` names. */
function entryBehind(href: string) {
    const entry = entries[top - 1];
    return entry?.screen === nativeGlassScope(parsePath(href)) ? entry : undefined;
}

/**
 * Whether Back to `href` is a step back in the history: the screen there returns as it was left.
 * A link opened from outside, or a page reached another way, has no such entry.
 */
export const isScreenBehind = (href: string) => Boolean(entryBehind(href));

/** Where the screen Back uncovers was left. */
export function scrollBehind(href: string): ScrollMark | undefined {
    const entry = entryBehind(href);
    return entry && marks.get(entry.key);
}
