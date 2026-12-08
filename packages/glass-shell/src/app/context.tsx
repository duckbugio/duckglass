import {type ReactNode, createContext, useContext, useMemo} from 'react';
import {
    type Location,
    UNSAFE_LocationContext as LocationContext,
    NavigationType,
    type RouteObject,
    useLocation,
} from 'react-router';
import {type Screen, resolveScreen} from '../manifest/screen';
import type {GlassManifest} from '../manifest/types';
import {useIntlRevision} from '../intl';
import {coveredBySheets} from '../router/sheets';
import {readSettingsEntry} from '../router/settingsLayer';

export type ShellConfig = {manifest: GlassManifest; routes: RouteObject[]};

const ShellContext = createContext<ShellConfig | null>(null);

/** The manifest and the app's routes, for every piece of chrome. */
export function ShellProvider({manifest, routes, children}: ShellConfig & {children: ReactNode}) {
    const value = useMemo(() => ({manifest, routes}), [manifest, routes]);
    return <ShellContext value={value}>{children}</ShellContext>;
}

export function useShell(): ShellConfig {
    const shell = useContext(ShellContext);
    if (!shell) throw new Error('glass-shell chrome must be rendered inside createGlassApp');
    return shell;
}

/** The manifest of the running app. */
export const useManifest = (): GlassManifest => useShell().manifest;

/**
 * The screen of a location (default: the location this component reads: the covered page for
 * the chrome, the live URL for content). Titles follow the language.
 */
export function useScreen(at?: Pick<Location, 'pathname' | 'search'>): Screen {
    const {manifest, routes} = useShell();
    const current = useLocation();
    const {pathname, search} = at ?? current;
    const revision = useIntlRevision();
    return useMemo(
        () => resolveScreen(manifest, routes, {pathname, search}),
        // The revision re-reads the titles after a language switch.
        [manifest, routes, pathname, search, revision],
    );
}

/**
 * The page under the open settings layer and sheets, known before they render; null without
 * either.
 */
export function useCoveredLocation(): Location | null {
    const location = useContext(LocationContext).location;
    const settings = readSettingsEntry(location);
    const base = useMemo(
        () => (settings ? {...location, ...settings.background} : location),
        [location, settings],
    );
    const screen = useScreen(base);
    return useMemo(
        () => coveredBySheets(base, screen.sheets) ?? (settings ? base : null),
        [base, screen.sheets, settings],
    );
}

/**
 * A sheet has its own URL, while the chrome behind it keeps describing the covered page. The
 * routed content itself always reads the live URL.
 */
export function CoveredLocation({
    content,
    children,
}: {
    content?: ReactNode;
    children: (content: ReactNode) => ReactNode;
}) {
    const covered = useCoveredLocation();
    const current = useContext(LocationContext);
    const value = useMemo(
        () => (covered ? {location: covered, navigationType: NavigationType.Pop} : current),
        [covered, current],
    );
    return (
        <LocationContext value={value}>
            {children(<LocationContext value={current}>{content}</LocationContext>)}
        </LocationContext>
    );
}
