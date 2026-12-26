import {useMemo} from 'react';
import {type Path, type RouteObject, useLocation} from 'react-router';
import {useManifest, useNavStateOf, useScreen, useShell} from '../app/context';
import {MORE_ID, MORE_PATH, type Screen, resolveScreen} from '../manifest/screen';
import type {GlassManifest} from '../manifest/types';
import {screensUnder} from './screenStack';

/** The tab of a fixed dock the screen belongs to by itself. */
const tabOf = ({dock}: GlassManifest, {activeId}: Screen) =>
    activeId === MORE_ID || dock?.includes(activeId ?? '') ? activeId : null;

/** Whether the screen is the first of its tab. Without a fixed dock every root is. */
export const isTabRoot = (manifest: GlassManifest, screen: Screen) =>
    screen.root && (!manifest.dock || tabOf(manifest, screen) !== null);

/** The tab a screen of no tab was opened in: the first one down the history. */
function ownerTab(manifest: GlassManifest, routes: RouteObject[], at: Path & {key: string}) {
    for (const {href, tab} of screensUnder(at)) {
        const owner = tab ?? tabOf(manifest, resolveScreen(manifest, routes, href));
        if (owner) return owner;
    }
    return MORE_ID;
}

/**
 * The screen of another section this one was opened from, `steps` down the history. A tab that
 * returned right here has nothing under it.
 */
function originOf(
    manifest: GlassManifest,
    routes: RouteObject[],
    at: Path & {key: string},
    activeId: string | null,
) {
    for (const [steps, {href, tab}] of screensUnder(at).entries()) {
        if (steps && resolveScreen(manifest, routes, href).activeId !== activeId)
            return {backHref: href, steps};
        if (tab) return null;
    }
    return null;
}

/** The hrefs of a fixed dock's tabs, which name the workspace they belong to; null without one. */
export function useTabsScope() {
    const {dock, sections} = useManifest();
    const nav = useNavStateOf();
    return (
        dock
            ?.map((id) => nav.sections[sections.findIndex((item) => item.id === id)]?.href)
            .join() ?? null
    );
}

export type TabScreen = Screen & {
    /** The lit tab. */
    tabId: string | null;
    /** How far down the history the screen Back leads to is; 0 when only its href is known. */
    steps: number;
};

/**
 * The screen as the phone's chrome shows it. With a fixed dock a section that is no tab is not a
 * root: it lies over the screen it was opened from, in that screen's tab.
 */
export function useTabScreen(): TabScreen {
    const screen = useScreen();
    const {manifest, routes} = useShell();
    const {sections} = useNavStateOf();
    const location = useLocation();
    return useMemo(() => {
        if (!manifest.dock || tabOf(manifest, screen))
            return {...screen, tabId: screen.activeId, steps: 0};
        const tabId = ownerTab(manifest, routes, location);
        if (!screen.root) return {...screen, tabId, steps: 0};
        const origin = originOf(manifest, routes, location, screen.activeId) ?? {
            backHref:
                sections[manifest.sections.findIndex(({id}) => id === tabId)]?.href ?? MORE_PATH,
            steps: 0,
        };
        return {...screen, ...origin, root: false, tabId};
    }, [manifest, routes, screen, sections, location]);
}
