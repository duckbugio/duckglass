import {
    type NavigateOptions,
    NavigationProvider,
    createNavigation,
    useNavigation,
} from '@duckbug/glass-ui';
import {MobileHeaderProviders} from '@duckbug/glass-ui/internal';
import {
    DetailSheet,
    HeaderTitleContext,
    type OpenSettings,
    SettingsLayerContext,
    SettingsOpenerContext,
} from '@duckbug/glass-ui/page';
import {type ReactNode, Suspense, useCallback, useEffect, useMemo, useState} from 'react';
import {type Location, type RouteObject, useLocation, useNavigate, useRoutes} from 'react-router';
import {SheetNavigationContext} from './sheetNavigation';

/** History state key of an entry shown as a settings layer over another page. */
export const SETTINGS_STATE = 'glassSettings';

type Place = Pick<Location, 'pathname' | 'search' | 'hash' | 'state'>;
/** The page a settings layer covers, and the layer's title. */
export type SettingsEntry = {background: Place; label: string};

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const isEntry = (value: unknown): value is SettingsEntry =>
    isRecord(value) &&
    typeof value.label === 'string' &&
    isRecord(value.background) &&
    typeof value.background.pathname === 'string';

export const readSettingsEntry = (location: Pick<Location, 'state'>): SettingsEntry | null => {
    const entry = isRecord(location.state) ? location.state[SETTINGS_STATE] : null;
    return isEntry(entry) ? entry : null;
};

export const withSettingsEntry = (state: unknown, entry: SettingsEntry) => ({
    ...(isRecord(state) ? state : {}),
    [SETTINGS_STATE]: entry,
});

/**
 * Inside a settings layer every navigation stays in the layer: it replaces the layer's history
 * entry, so one Back (or the close button) leaves the settings, and carries the layer's entry.
 */
export const settingsLayerNavigationOptions = (
    entry: SettingsEntry,
    options?: NavigateOptions,
): NavigateOptions => ({
    ...options,
    replace: true,
    state: withSettingsEntry(options?.state, entry),
});

const place = ({pathname, search, hash, state}: Location): Place => ({
    pathname,
    search,
    hash,
    state,
});

/** The kit's navigation and the shell's links inside the layer follow the layer's semantics. */
function SettingsNavigation({entry, children}: {entry: SettingsEntry; children: ReactNode}) {
    const outer = useNavigation();
    const transform = useCallback(
        (_href: string, options?: NavigateOptions) =>
            settingsLayerNavigationOptions(entry, options),
        [entry],
    );
    const navigation = useMemo(
        () =>
            createNavigation(
                (href, options) => outer.navigate(href, transform(href, options)),
                outer.open,
            ),
        [outer, transform],
    );
    return (
        <SheetNavigationContext value={transform}>
            <NavigationProvider value={navigation}>{children}</NavigationProvider>
        </SheetNavigationContext>
    );
}

function LayerRoutes({routes, location}: {routes: RouteObject[]; location: Location}) {
    return useRoutes(routes, location);
}

/**
 * The app's routes, with settings opened as a layer: a `SettingsButton` (through
 * `SettingsOpenerContext`) shows its route in a sheet over the current page, which stays mounted
 * and keeps its chrome.
 */
export function SettingsRoutes({routes, fallback}: {routes: RouteObject[]; fallback: ReactNode}) {
    const location = useLocation();
    const navigate = useNavigate();
    const entry = readSettingsEntry(location);
    // The layer keeps its last route while it slides away.
    const [leaving, setLeaving] = useState<{entry: SettingsEntry; location: Location} | null>(null);
    useEffect(() => {
        if (entry) setLeaving({entry, location});
    }, [entry, location]);
    const shown = entry ? {entry, location} : leaving;
    const open = useCallback<OpenSettings>(
        (href, label, options) =>
            navigate(href, {
                ...options,
                replace: entry ? true : options?.replace,
                state: withSettingsEntry(
                    options?.state,
                    entry ?? {background: place(location), label},
                ),
            }),
        [entry, location, navigate],
    );
    const primary = useRoutes(routes, entry ? entry.background : location);
    return (
        <SettingsOpenerContext value={open}>
            {primary}
            {shown ? (
                <SettingsNavigation entry={shown.entry}>
                    <MobileHeaderProviders>
                        <SettingsLayerContext value={{label: shown.entry.label}}>
                            <HeaderTitleContext value={shown.entry.label}>
                                <DetailSheet
                                    open={Boolean(entry)}
                                    size="compact"
                                    title={shown.entry.label}
                                    onClose={() => navigate(-1)}
                                    onExited={() => setLeaving(null)}
                                >
                                    <Suspense fallback={fallback}>
                                        <LayerRoutes routes={routes} location={shown.location} />
                                    </Suspense>
                                </DetailSheet>
                            </HeaderTitleContext>
                        </SettingsLayerContext>
                    </MobileHeaderProviders>
                </SettingsNavigation>
            ) : null}
        </SettingsOpenerContext>
    );
}
