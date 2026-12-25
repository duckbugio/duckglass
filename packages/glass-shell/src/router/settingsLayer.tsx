import {
    type NavigateOptions,
    NavigationProvider,
    createNavigation,
    useAppStarting,
    useNavigation,
} from '@duckbugio/glass-ui';
import {MobileHeaderProviders, useActiveMobileHeaderAction} from '@duckbugio/glass-ui/internal';
import {
    DetailSheet,
    HeaderActionButton,
    HeaderTitleContext,
    LayerCloseContext,
    type LayerHeader,
    LayerHeaderContext,
    type OpenSettings,
    SettingsBackgroundContext,
    SettingsLayerContext,
    SettingsOpenerContext,
} from '@duckbugio/glass-ui/page';
import {
    type ComponentProps,
    type ReactNode,
    Suspense,
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react';
import {
    type Location,
    type RouteObject,
    parsePath,
    useLocation,
    useNavigate,
    useRoutes,
} from 'react-router';
import {matchGlassRoute, resolveScreen} from '../manifest/screen';
import type {GlassManifest} from '../manifest/types';
import type {GlassRouteLayer} from './glassRoute';
import {SheetNavigationContext} from './sheetNavigation';

/** History state key of an entry shown as a settings layer over another page. */
export const SETTINGS_STATE = 'glassSettings';

type Place = Pick<Location, 'pathname' | 'search' | 'hash' | 'state'>;
/**
 * The page a settings layer covers, and the layer's title. `replaceOnClose`: the layer was
 * opened by a cold link over its route's `parent`, so closing replaces it with that page.
 * `root`: the href the layer opened on; a layer route below it is a nested step with its own
 * title and a Back to `root`.
 */
export type SettingsEntry = {
    background: Place;
    label: string;
    replaceOnClose?: boolean;
    root?: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const isEntry = (value: unknown): value is SettingsEntry =>
    isRecord(value) &&
    typeof value.label === 'string' &&
    isRecord(value.background) &&
    typeof value.background.pathname === 'string';

/** The layer entry stamped on a history entry, unchecked (see `layerEntryOf`). */
export const readSettingsEntry = (location: Pick<Location, 'state'>): SettingsEntry | null => {
    const entry = isRecord(location.state) ? location.state[SETTINGS_STATE] : null;
    return isEntry(entry) ? entry : null;
};

/** The layer a location's route opens in (`glassRoute({layer})`), if any. */
export const layerOf = (
    routes: RouteObject[],
    location: Partial<Pick<Location, 'pathname' | 'search'>> | string,
): GlassRouteLayer | undefined => {
    const {handle, match} = matchGlassRoute(routes, location);
    return typeof handle?.layer === 'function' ? handle.layer(match) : handle?.layer;
};

/** Whether a location is a layer route (`glassRoute({layer: 'settings' | 'detail'})`). */
export const isLayerRoute = (
    routes: RouteObject[],
    location: Partial<Pick<Location, 'pathname' | 'search'>> | string,
) => layerOf(routes, location) !== undefined;

/**
 * The layer entry of a location: only a layer route is shown as a layer; history state on any
 * other entry (a stale or foreign one) is ignored.
 */
export const layerEntryOf = (routes: RouteObject[], location: Location): SettingsEntry | null =>
    isLayerRoute(routes, location) ? readSettingsEntry(location) : null;

export const withSettingsEntry = (state: unknown, entry: SettingsEntry) => ({
    ...(isRecord(state) ? state : {}),
    [SETTINGS_STATE]: entry,
});

/**
 * Inside a settings layer a navigation to another layer route stays in the layer: it replaces
 * the layer's history entry, so one Back (or the close button) leaves the settings, and carries
 * the layer's entry. A navigation anywhere else leaves the layer with a plain push.
 */
export const settingsLayerNavigationOptions = (
    entry: SettingsEntry,
    staysInLayer: boolean,
    options?: NavigateOptions,
): NavigateOptions | undefined =>
    staysInLayer
        ? {...options, replace: true, state: withSettingsEntry(options?.state, entry)}
        : options;

type LayerNavigation = (href: string, options?: NavigateOptions) => NavigateOptions | undefined;

const LayerNavigationContext = createContext<LayerNavigation | null>(null);

const unchanged: LayerNavigation = (_href, options) => options;

/**
 * For an app's own React Router navigation (`setSearchParams` on a tab, a link): the options for
 * going to `href`. Inside a layer, to another layer route, they keep it in the layer; anywhere
 * else, and outside a layer, they are returned unchanged. The kit's own navigation
 * (`useNavigation`) needs none of this.
 */
export function useSettingsLayerNavigation(): LayerNavigation {
    return useContext(LayerNavigationContext) ?? unchanged;
}

const place = ({pathname, search, hash, state}: Location): Place => ({
    pathname,
    search,
    hash,
    state,
});

const hrefOf = ({pathname, search, hash}: Place) => `${pathname}${search}${hash}`;

/** The kit's navigation and the shell's links inside the layer follow the layer's semantics. */
function SettingsNavigation({
    entry,
    isLayer,
    children,
}: {
    entry: SettingsEntry;
    isLayer: (href: string) => boolean;
    children: ReactNode;
}) {
    const outer = useNavigation();
    const transform = useCallback(
        (href: string, options?: NavigateOptions) =>
            settingsLayerNavigationOptions(entry, isLayer(href), options) ?? {},
        [entry, isLayer],
    );
    const navigation = useMemo(
        () =>
            createNavigation(
                (href, options) => outer.navigate(href, transform(href, options)),
                outer.open,
            ),
        [outer, transform],
    );
    // The shell's links apply the transforms of every enclosing layer and sheet; the kit's
    // navigation reaches the outer ones through `outer`.
    const parent = useContext(SheetNavigationContext);
    const composed = useCallback(
        (href: string, options?: NavigateOptions) => {
            const next = transform(href, options);
            return parent ? parent(href, next) : next;
        },
        [parent, transform],
    );
    return (
        <LayerNavigationContext value={transform}>
            <SheetNavigationContext value={composed}>
                <NavigationProvider value={navigation}>{children}</NavigationProvider>
            </SheetNavigationContext>
        </LayerNavigationContext>
    );
}

/**
 * A layer route below the one the layer opened on is a nested step: its own title (the route's
 * `title`), and Back to the layer's first page in the header's leading place. Null on the
 * layer's first page.
 */
function useNestedStep(
    manifest: GlassManifest,
    routes: RouteObject[],
    shown: {entry: SettingsEntry; location: Location} | null,
): string | null {
    return useMemo(() => {
        if (!shown?.entry.root) return null;
        const root = parsePath(shown.entry.root);
        const {pathname, search} = shown.location;
        if (root.pathname === pathname && (root.search ?? '') === search) return null;
        return resolveScreen(manifest, routes, shown.location).title || null;
    }, [manifest, routes, shown]);
}

function LayerRoutes({routes, location}: {routes: RouteObject[]; location: Location}) {
    return useRoutes(routes, location);
}

/**
 * The entry of the live location: its stamped state; else, on a layer route reached without it
 * (a plain link inside the layer), the entry it was shown with; else, on a cold link to a layer
 * route with a `parent`, a layer over that parent which closes by replacing itself.
 */
function useLayerEntry(manifest: GlassManifest, routes: RouteObject[], location: Location) {
    const navigate = useNavigate();
    const layer = isLayerRoute(routes, location);
    const stamped = layer ? readSettingsEntry(location) : null;
    const [remembered, setRemembered] = useState<SettingsEntry | null>(null);
    const parent = useMemo(() => {
        if (!layer || stamped) return null;
        const {backHref} = resolveScreen(manifest, routes, location);
        return backHref ? parsePath(backHref) : null;
    }, [layer, stamped, manifest, routes, location]);
    // A plain link inside the open layer keeps it; a layer route of another page (a push or a
    // universal link while one is open) opens over its own page instead.
    const kept =
        remembered && (!parent || parent.pathname === remembered.background.pathname)
            ? remembered
            : null;
    const cold = useMemo(() => {
        if (!layer || stamped || kept || !parent) return null;
        const {pathname = '/', search = '', hash = ''} = parent;
        const screen = resolveScreen(manifest, routes, location);
        return {
            background: {pathname, search, hash, state: null},
            label: screen.title,
            replaceOnClose: true,
            root: hrefOf(location),
        } satisfies SettingsEntry;
    }, [layer, stamped, kept, parent, manifest, routes, location]);
    const entry = stamped ?? (layer ? (kept ?? cold) : null);
    useEffect(() => {
        setRemembered(entry);
        // Re-stamp an entry that lost its state, so Back and a reload keep the layer.
        if (entry && !stamped)
            navigate(hrefOf(location), {
                replace: true,
                state: withSettingsEntry(location.state, entry),
            });
    }, [entry, stamped, location, navigate]);
    return entry;
}

/** The sheet shows the action its page registers (`useHeaderAction`), as the phone header does. */
function LayerDetailSheet({headerActions, ...props}: ComponentProps<typeof DetailSheet>) {
    const action = useActiveMobileHeaderAction();
    return (
        <DetailSheet
            {...props}
            headerActions={
                headerActions ?? (action ? <HeaderActionButton action={action} /> : null)
            }
        />
    );
}

type Shown = {entry: SettingsEntry; location: Location};

/**
 * The layer's sheet: compact for settings (with nested steps), full for a detail record. The
 * shown page may set its header (`LayerHeaderContext`) and close it (`LayerCloseContext`).
 */
function LayerSheet({
    manifest,
    routes,
    shown,
    open,
    isLayer,
    close,
    back,
    onExited,
    fallback,
}: {
    manifest: GlassManifest;
    routes: RouteObject[];
    shown: Shown;
    open: boolean;
    isLayer: (href: string) => boolean;
    close: () => void;
    back: () => void;
    onExited: () => void;
    fallback: ReactNode;
}) {
    const detail = layerOf(routes, shown.location) === 'detail';
    // A detail layer moves from record to record in place; a settings layer has nested steps.
    const step = useNestedStep(manifest, routes, detail ? null : shown);
    // The header the shown page sets; another page starts from its route's title.
    const href = hrefOf(shown.location);
    const [header, setHeader] = useState<{href: string; value: LayerHeader} | null>(null);
    const setLayerHeader = useCallback(
        (value: LayerHeader | null) => setHeader(value ? {href, value} : null),
        [href],
    );
    const own = header?.href === href ? header.value : null;
    const title = own?.title ?? step ?? shown.entry.label;
    return (
        <SettingsNavigation entry={shown.entry} isLayer={isLayer}>
            <MobileHeaderProviders>
                <SettingsLayerContext value={{label: title}}>
                    <HeaderTitleContext value={title}>
                        <LayerCloseContext value={close}>
                            <LayerHeaderContext value={setLayerHeader}>
                                <LayerDetailSheet
                                    open={open}
                                    size={detail ? undefined : 'compact'}
                                    scroll={!detail}
                                    title={title}
                                    subtitle={own?.subtitle}
                                    headerActions={own?.actions}
                                    backButton={step !== null}
                                    onBack={step === null ? undefined : back}
                                    onClose={close}
                                    onExited={onExited}
                                >
                                    <Suspense fallback={fallback}>
                                        <LayerRoutes routes={routes} location={shown.location} />
                                    </Suspense>
                                </LayerDetailSheet>
                            </LayerHeaderContext>
                        </LayerCloseContext>
                    </HeaderTitleContext>
                </SettingsLayerContext>
            </MobileHeaderProviders>
        </SettingsNavigation>
    );
}

/**
 * The app's routes, with settings and records opened as layers: a `SettingsButton` (through
 * `SettingsOpenerContext`) shows a layer route in a sheet over the current page, which stays
 * mounted and keeps its chrome. A button whose href is not a layer route navigates.
 */
export function SettingsRoutes({
    manifest,
    routes,
    fallback,
}: {
    manifest: GlassManifest;
    routes: RouteObject[];
    fallback: ReactNode;
}) {
    const location = useLocation();
    const navigate = useNavigate();
    const entry = useLayerEntry(manifest, routes, location);
    // The layer keeps its last route while it slides away.
    const [leaving, setLeaving] = useState<Shown | null>(null);
    useEffect(() => {
        if (entry) setLeaving({entry, location});
    }, [entry, location]);
    // A cold link opens the layer once the startup splash is gone, over the page it covers.
    const starting = useAppStarting();
    const current = entry ? {entry, location} : leaving;
    const shown = starting ? null : current;
    const isLayer = useCallback((href: string) => isLayerRoute(routes, href), [routes]);
    const open = useCallback<OpenSettings>(
        (href, label, options) => {
            if (!isLayer(href)) {
                navigate(href, options);
                return;
            }
            navigate(href, {
                ...options,
                replace: entry ? true : options?.replace,
                state: withSettingsEntry(
                    options?.state,
                    entry ?? {background: place(location), label, root: href},
                ),
            });
        },
        [entry, isLayer, location, navigate],
    );
    const close = useCallback(() => {
        if (!entry) return;
        if (entry.replaceOnClose)
            navigate(hrefOf(entry.background), {replace: true, state: entry.background.state});
        else navigate(-1);
    }, [entry, navigate]);
    const back = useCallback(() => {
        if (!entry?.root) return;
        navigate(entry.root, {replace: true, state: withSettingsEntry(null, entry)});
    }, [entry, navigate]);
    const primary = useRoutes(routes, entry ? entry.background : location);
    return (
        <SettingsOpenerContext value={open}>
            <SettingsBackgroundContext value={Boolean(entry)}>{primary}</SettingsBackgroundContext>
            {shown ? (
                <LayerSheet
                    manifest={manifest}
                    routes={routes}
                    shown={shown}
                    open={Boolean(entry)}
                    isLayer={isLayer}
                    close={close}
                    back={back}
                    onExited={() => setLeaving(null)}
                    fallback={fallback}
                />
            ) : null}
        </SettingsOpenerContext>
    );
}
