import {
    AppStartupBoundary,
    LayoutMediaProvider,
    type Navigation,
    NavigationProvider,
    RouteErrorPage,
    createNavigation,
    getCompactMediaQuery,
    useAppStarting,
    useMediaQuery,
} from '@duckbugio/glass-ui';
import {BackUnderlayChromeContext, MobileHeaderProviders} from '@duckbugio/glass-ui/internal';
import {HeaderTitleContext} from '@duckbugio/glass-ui/page';
import {
    type ComponentType,
    type ReactNode,
    Suspense,
    useEffect,
    useLayoutEffect,
    useMemo,
    useState,
} from 'react';
import {createPortal} from 'react-dom';
import {
    Navigate,
    Outlet,
    type RouteObject,
    useLocation,
    useNavigate,
    useRouteError,
    useRoutes,
} from 'react-router';
import {AppShell} from '../chrome/AppShell';
import {useBackChrome} from '../chrome/BackChrome';
import {moreRoute} from '../chrome/MorePage';
import {EmptyStateProvider} from '../chrome/EmptyStateProvider';
import {PageLeadProvider} from '../chrome/DesktopHeading';
import {DockSearchFallback} from '../chrome/MobileNavigation';
import {RouteLoadingFallback} from '../chrome/RouteLoadingFallback';
import {ShellNativeGlassScope} from '../chrome/nativeScope';
import {useRouteContentHost} from '../chrome/useRouteContentHost';
import {findSection} from '../manifest/screen';
import type {GlassManifest} from '../manifest/types';
import {BackRouteContext} from '../router/backRoute';
import {type GlassRouteObject, toRouteObjects} from '../router/glassRoute';
import {SettingsRoutes} from '../router/settingsLayer';
import {SheetHost, validateSheets} from '../router/sheets';
import {NavStateProvider, ShellProvider, useManifest, useScreen} from './context';
import {useShellCanvas} from './canvas';

/** How the app's own start gates the splash; each function is a hook. */
export type GlassStartup = {
    /** Hook; the app's own start (settings, first data) is done. Default: ready. */
    useReady?: () => boolean;
    /** Hook; first loads the mounted page still waits for. */
    usePending?: () => number;
    /** The splash and route loading indicator; a spinner by default. */
    indicator?: ReactNode;
    /** Called once the splash has gone. */
    onReady?: () => void;
    /** A second way out of a slow start (a network setting), offered after `recoveryDelay` ms. */
    recoveryAction?: ReactNode;
    recoveryDelay?: number;
};

export type GlassRootConfig = {
    manifest: GlassManifest;
    /** Plain route objects with `glassRoute` handles (no data-router fields). */
    routes: GlassRouteObject[];
    startup?: GlassStartup;
    /** Opens an href outside the app (a modified click): the browser from a desktop shell. */
    open?: Navigation['open'];
    /**
     * The app's providers that need the router (a store that navigates, a listener of the
     * location), inside the router around every route; `providers` of `createGlassApp` wrap
     * the router from outside.
     */
    inRouter?: ComponentType<{children: ReactNode}>;
    /**
     * Every render error of a route (the route error page shows it) and of the app's providers,
     * and React's recoverable errors.
     */
    onError?: (error: unknown) => void;
};

const ready = () => true;
const noSubtitle = (): string | undefined => undefined;
const PassThrough = ({children}: {children: ReactNode}) => children;
const nothingPending = () => 0;

/** The kit's navigation is the router's. */
function RouterNavigation({open, children}: {open?: Navigation['open']; children: ReactNode}) {
    const navigate = useNavigate();
    const navigation = useMemo(
        () =>
            createNavigation((href, options) => {
                navigate(href, options);
            }, open),
        [navigate, open],
    );
    return <NavigationProvider value={navigation}>{children}</NavigationProvider>;
}

function BackRoutePage({routes}: {routes: RouteObject[]}) {
    return useRoutes(routes);
}

/** The Back underlay renders the parent route with the app's own route table. */
function BackRoutes({
    routes,
    indicator,
    children,
}: {
    routes: RouteObject[];
    indicator?: ReactNode;
    children: ReactNode;
}) {
    const value = useMemo(
        () => ({
            routes,
            renderRoute: () => (
                <Suspense fallback={<RouteLoadingFallback insideShell indicator={indicator} />}>
                    <BackRoutePage routes={routes} />
                </Suspense>
            ),
        }),
        [routes, indicator],
    );
    return <BackRouteContext value={value}>{children}</BackRouteContext>;
}

/** `Section · App`, or the app's name on its own. */
function useDocumentTitle() {
    const manifest = useManifest();
    const screen = useScreen();
    // A static manifest: the same hook on every render.
    const useSubtitle = manifest.app.useSubtitle ?? noSubtitle;
    const subtitle = useSubtitle();
    useEffect(() => {
        const name = subtitle ? `${manifest.app.name} · ${subtitle}` : manifest.app.name;
        document.title =
            screen.title && screen.title !== manifest.app.name ? `${screen.title} · ${name}` : name;
    }, [manifest, screen.title, subtitle]);
}

/** Phone scroll bars stay hidden while the shell is mounted, except on an immersive screen. */
function useMobileScrollbars(immersive: boolean) {
    useEffect(() => {
        const className = 'dg-mobile-scrollbar-hidden';
        const roots = [document.documentElement, document.body];
        roots.forEach((root) => root.classList.toggle(className, !immersive));
        return () => roots.forEach((root) => root.classList.remove(className));
    }, [immersive]);
}

const signedIn = () => false;
const noPath = (): string | undefined => undefined;

/** The home section's href: its `usePath` hook when it has one, else its `path`. */
function useHomeHref(): string {
    const manifest = useManifest();
    const home = findSection(manifest, manifest.home);
    // A static manifest: the same hook on every render.
    const usePath = home?.usePath ?? noPath;
    return usePath() ?? home?.path ?? '/';
}
const notPending = (): ReactNode => null;

const StartupRouteFallback = ({indicator}: {indicator?: ReactNode}) => {
    const starting = useAppStarting();
    return (
        <>
            <DockSearchFallback />
            {starting ? null : <RouteLoadingFallback insideShell indicator={indicator} />}
        </>
    );
};

const RouteCommitted = ({onReady}: {onReady: (ready: boolean) => void}) => {
    useLayoutEffect(() => onReady(true), [onReady]);
    return null;
};

/** On a phone the header shows the page title: a section heading repeating it is dropped. */
function HeaderTitle({isMobile, children}: {isMobile: boolean; children: ReactNode}) {
    const screen = useScreen();
    return (
        <HeaderTitleContext value={isMobile ? screen.title : null}>{children}</HeaderTitleContext>
    );
}

function Shell({routes, startup = {}}: {routes: RouteObject[]; startup?: GlassStartup}) {
    const useReady = startup.useReady ?? ready;
    const usePending = startup.usePending ?? nothingPending;
    const appReady = useReady();
    const pending = usePending();
    const isMobile = useMediaQuery(getCompactMediaQuery());
    const content = useRouteContentHost();
    const backChrome = useBackChrome();
    const screen = useScreen();
    const manifest = useManifest();
    const [routeReady, setRouteReady] = useState(false);
    return (
        <AppStartupBoundary
            ready={appReady && routeReady}
            pending={pending}
            indicator={startup.indicator}
            onReady={startup.onReady}
            recoveryAction={startup.recoveryAction}
            recoveryDelay={startup.recoveryDelay}
        >
            <LayoutMediaProvider isMobileLayout={isMobile}>
                <NavStateProvider>
                    <EmptyStateProvider>
                        <MobileHeaderProviders>
                            <AppShell isMobile={isMobile}>{content.slot}</AppShell>
                            {/* Route content renders through a portal, outside the shell's tree:
                            it keeps one tree while the chrome swaps between devices. */}
                            {createPortal(
                                <BackUnderlayChromeContext value={isMobile ? backChrome : null}>
                                    <HeaderTitle isMobile={isMobile}>
                                        <PageLeadProvider isMobile={isMobile}>
                                            <Suspense
                                                fallback={
                                                    <StartupRouteFallback
                                                        indicator={startup.indicator}
                                                    />
                                                }
                                            >
                                                <SettingsRoutes
                                                    manifest={manifest}
                                                    routes={routes}
                                                    fallback={
                                                        <RouteLoadingFallback
                                                            insideShell
                                                            indicator={startup.indicator}
                                                        />
                                                    }
                                                />
                                                <RouteCommitted onReady={setRouteReady} />
                                            </Suspense>
                                        </PageLeadProvider>
                                        <SheetHost
                                            sheets={screen.sheets}
                                            fallback={
                                                <RouteLoadingFallback
                                                    insideShell
                                                    indicator={startup.indicator}
                                                />
                                            }
                                        />
                                    </HeaderTitle>
                                </BackUnderlayChromeContext>,
                                content.host,
                            )}
                        </MobileHeaderProviders>
                    </EmptyStateProvider>
                </NavStateProvider>
            </LayoutMediaProvider>
        </AppStartupBoundary>
    );
}

/**
 * The root route's element: the session gate, `/` to the home section, standalone routes
 * without chrome, and the shell around every other route.
 */
function GlassLayout({routes, startup}: {routes: RouteObject[]; startup?: GlassStartup}) {
    const manifest = useManifest();
    const location = useLocation();
    const screen = useScreen(location);
    useDocumentTitle();
    useMobileScrollbars(screen.layout === 'immersive');
    // Standalone routes too: sign-in is the first screen after the launch screen.
    useShellCanvas(true);
    // Hooks of a static manifest: called in the same order on every render.
    const useSignedOut = manifest.signedOut?.useSignedOut ?? signedIn;
    const useSessionPending = manifest.signedOut?.usePending ?? notPending;
    const signedOut = useSignedOut();
    const sessionPending = useSessionPending();
    const homeHref = useHomeHref();

    // A standalone page's chunk loads under the same indicator as the shell's routes.
    if (screen.layout === 'standalone')
        return (
            <Suspense fallback={<RouteLoadingFallback indicator={startup?.indicator} />}>
                <Outlet />
            </Suspense>
        );
    if (sessionPending)
        return sessionPending === true ? (
            <RouteLoadingFallback indicator={startup?.indicator} />
        ) : (
            <>{sessionPending}</>
        );
    if (signedOut && manifest.signedOut) {
        const returnTo = `${location.pathname}${location.search}${location.hash}`;
        return <Navigate to={manifest.signedOut.redirect(returnTo)} replace />;
    }
    if (location.pathname === '/' && homeHref !== '/') return <Navigate to={homeHref} replace />;
    return <Shell routes={routes} startup={startup} />;
}

/** The root route's error page; "Go home" leads to the home section. */
function GlassRouteError({onError}: {onError?: (error: unknown) => void}) {
    const error = useRouteError();
    const homeHref = useHomeHref();
    useEffect(() => {
        onError?.(error);
    }, [error, onError]);
    return <RouteErrorPage error={error} homeHref={homeHref} />;
}

type ShellRoutes = Omit<GlassRootConfig, 'routes'> & {routes: RouteObject[]};

function GlassRoot({config, children}: {config: ShellRoutes; children: ReactNode}) {
    return (
        <ShellProvider manifest={config.manifest} routes={config.routes}>
            <RouterNavigation open={config.open}>
                <BackRoutes routes={config.routes} indicator={config.startup?.indicator}>
                    <ShellNativeGlassScope>{children}</ShellNativeGlassScope>
                </BackRoutes>
            </RouterNavigation>
        </ShellProvider>
    );
}

/**
 * The route table `createGlassApp` hands to the router: one root route around the app's routes,
 * with the shell as its element. Exposed for tests and for apps that build their own router.
 * Refuses data-router fields and conflicting sheet parameters.
 */
export const createGlassRoutes = (config: GlassRootConfig): RouteObject[] => {
    const own = toRouteObjects(config.routes);
    const routes = config.manifest.dock ? [...own, moreRoute] : own;
    const InRouter = config.inRouter ?? PassThrough;
    validateSheets(routes);
    const shell = {...config, routes};
    return [
        {
            element: (
                <GlassRoot config={shell}>
                    <InRouter>
                        <GlassLayout routes={routes} startup={config.startup} />
                    </InRouter>
                </GlassRoot>
            ),
            errorElement: (
                <GlassRoot config={shell}>
                    <GlassRouteError onError={config.onError} />
                </GlassRoot>
            ),
            // `/` matches the shell, which opens the home section there.
            children: [...routes, {index: true, element: null}],
        },
    ];
};
