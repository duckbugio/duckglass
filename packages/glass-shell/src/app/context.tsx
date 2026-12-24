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
import {type SheetDef, coveredBySheets} from '../router/sheets';
import {layerEntryOf} from '../router/settingsLayer';

/** What the manifest's hooks returned, resolved once per render of the shell. */
export type NavState = {
    sections: {visible: boolean; badge: number | undefined; href: string}[];
    avatar: {src?: string; name: string} | null;
    subtitle?: string;
    /** The person apart from the workspace `avatar` stands for (`AccountSlot.workspace`). */
    person?: {src?: string; name: string} | null;
};

export type ShellConfig = {manifest: GlassManifest; routes: RouteObject[]};

const ShellContext = createContext<ShellConfig | null>(null);

/** The manifest and the app's routes, for every piece of chrome. */
export function ShellProvider({manifest, routes, children}: ShellConfig & {children: ReactNode}) {
    const value = useMemo(() => ({manifest, routes}), [manifest, routes]);
    return <ShellContext value={value}>{children}</ShellContext>;
}

const noAvatar = () => null;
const noSubtitle = (): string | undefined => undefined;

const NavStateContext = createContext<NavState | null>(null);

/**
 * Calls the manifest's section and account hooks once, where the chrome is drawn (never for a
 * signed-out visitor or a standalone route), so the sidebar, drawer, dock and their
 * Back-preview copies read one result. A manifest is static, so the order of the calls never
 * changes.
 */
export function NavStateProvider({children}: {children: ReactNode}) {
    const {manifest} = useShell();
    const sections = manifest.sections.map((section) => ({
        visible: section.useVisible ? section.useVisible() : true,
        badge: section.useBadge ? section.useBadge() : undefined,
        href: section.usePath ? section.usePath() : section.path,
    }));
    const useAvatar = manifest.account?.useAvatar ?? noAvatar;
    const useSubtitle = manifest.account?.useSubtitle ?? noSubtitle;
    const usePerson = manifest.account?.workspace?.usePerson ?? noAvatar;
    const avatar = useAvatar();
    const person = usePerson();
    const subtitle = useSubtitle();
    // One object while the results stay the same, so the chrome does not re-render for nothing.
    const key = JSON.stringify({sections, avatar, subtitle, person});
    const value = useMemo(() => JSON.parse(key) as NavState, [key]);
    return <NavStateContext value={value}>{children}</NavStateContext>;
}

const EMPTY_NAV: NavState = {sections: [], avatar: null};

/** The results of the manifest's hooks (`NavStateProvider`). */
export const useNavStateOf = (): NavState => useContext(NavStateContext) ?? EMPTY_NAV;

export function useShell(): ShellConfig {
    const shell = useContext(ShellContext);
    if (!shell) throw new Error('glass-shell chrome must be rendered inside createGlassApp');
    return shell;
}

/** The manifest of the running app. */
export const useManifest = (): GlassManifest => useShell().manifest;

/** The sheets the live location accepts; null outside the shell. */
export function useAcceptedSheets(): SheetDef[] | null {
    const shell = useContext(ShellContext);
    const {pathname, search} = useLocation();
    return useMemo(
        () =>
            shell ? resolveScreen(shell.manifest, shell.routes, {pathname, search}).sheets : null,
        [shell, pathname, search],
    );
}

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
    const {routes} = useShell();
    const settings = layerEntryOf(routes, location);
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
