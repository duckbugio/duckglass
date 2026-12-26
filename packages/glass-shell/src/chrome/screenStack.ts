import {nativeGlassScope} from '@duckbugio/glass-ui/page';
import {NavigationType, type Path, createPath, parsePath} from 'react-router';

export type ScrollMark = {main: number; viewport: number};

type Entry = {
    key: string;
    screen: string;
    href: string;
    /** The tab a tap on the dock went to: nothing under this entry belongs to it. */
    tab?: string;
};

const marks = new Map<string, ScrollMark>();

/** The screens this window went through, and the one on top now. */
let entries: Entry[] = [];
let top = -1;

export const scrollMark = (key: string) => marks.get(key);
export const setScrollMark = (key: string, mark: ScrollMark) => marks.set(key, mark);

/** Where each tab of a fixed dock was left, for one set of tabs (`scope`). */
const tabs = new Map<string, {href: string; key: string}>();
let tabsScope = '';

/** A tab's hrefs change with the workspace: what was open in another one is forgotten. */
export function rememberTab(scope: string, id: string, screen: {href: string; key: string}) {
    if (tabsScope !== scope) tabs.clear();
    tabsScope = scope;
    tabs.set(id, screen);
}

/** The screen a tab returns to, if this window left one there. */
export const tabHref = (scope: string, id: string) =>
    tabsScope === scope ? tabs.get(id)?.href : undefined;

const TAB_STATE = 'dgTab';

/** The history state of a tap on a tab. */
export const tabState = (id: string) => ({[TAB_STATE]: id});

export const openedTab = ({state}: {state?: unknown}): string | undefined =>
    (state as Record<string, string | undefined> | null)?.[TAB_STATE];

/**
 * Notes the screen a navigation put on top; a step to an unknown entry starts the stack anew.
 * Noting the same entry again changes nothing, so a repeated render is harmless.
 */
export function noteScreen(
    location: Path & {key: string; state?: unknown},
    navigation: NavigationType,
) {
    const href = createPath(location);
    const tab = openedTab(location);
    const entry: Entry = {key: location.key, screen: nativeGlassScope(location), href, tab};
    const known = entries.findIndex(
        ({key, screen}) => key === entry.key && screen === entry.screen,
    );
    if (known >= 0) top = known;
    else if (navigation === NavigationType.Pop) {
        entries = [entry];
        top = 0;
        tabs.clear();
    } else {
        // The tab returns to its screen where that was left.
        const left = tab ? tabs.get(tab) : undefined;
        const mark = left?.href === href ? marks.get(left.key) : undefined;
        if (mark) marks.set(entry.key, mark);
        if (navigation === NavigationType.Replace) entry.tab ??= entries[top]?.tab;
        const kept = navigation === NavigationType.Push ? top + 1 : Math.max(top, 0);
        entries = [...entries.slice(0, kept), entry];
        top = kept;
    }
}

/** The screens from `at` down the history, itself first. */
export function screensUnder(at: Path & {key: string}): Pick<Entry, 'href' | 'tab'>[] {
    const screen = nativeGlassScope(at);
    let index = Math.min(top, entries.length - 1);
    while (index >= 0 && entries[index].screen !== screen) index -= 1;
    return entries.slice(0, index + 1).toReversed();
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
