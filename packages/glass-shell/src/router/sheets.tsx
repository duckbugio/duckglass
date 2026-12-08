import {NavigationProvider, createNavigation, useNavigation} from '@duckbug/glass-ui';
import {MobileHeaderProviders} from '@duckbug/glass-ui/internal';
import {DetailSheet, type DetailSheetSize, SettingsLayerContext} from '@duckbug/glass-ui/page';
import {
    type ComponentType,
    type LazyExoticComponent,
    type ReactNode,
    Suspense,
    createContext,
    lazy,
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useMemo,
    useState,
} from 'react';
import {type Location, type NavigateOptions, useLocation, useNavigate} from 'react-router';
import {type SpaLinkProps, buildSearchParamsHref, spaLinkClickHandler} from './links';
import {
    SHEET_STATE,
    SheetNavigationContext,
    sheetNavigationOptions,
    stateWith,
} from './sheetNavigation';

/** What a sheet's component receives. */
export type SheetProps = {id: string; close: () => void};

export type SheetDef = {
    /** The query parameter that addresses the sheet: `/invoices?invoice=42`. */
    param: string;
    /** `wide` content sheet | `compact` form or settings sheet. */
    size?: DetailSheetSize;
    /** The module whose default export is the sheet's content. */
    load: () => Promise<{default: ComponentType<SheetProps>}>;
    /** The sheet's title until its content names it (`useSheetHeader`). */
    title?: (id: string) => string;
};

const components = new WeakMap<SheetDef, LazyExoticComponent<ComponentType<SheetProps>>>();
const componentOf = (sheet: SheetDef) => {
    let component = components.get(sheet);
    if (!component) {
        component = lazy(sheet.load);
        components.set(sheet, component);
    }
    return component;
};

/** Declares a sheet addressed by a query parameter; the shell mounts it over the page. */
export const defineSheet = (sheet: SheetDef): SheetDef => sheet;

const openedInPlace = (location: Location, param: string) => {
    const state: unknown = location.state;
    return Boolean(
        state && typeof state === 'object' && SHEET_STATE in state && state[SHEET_STATE] === param,
    );
};

/** The href of the current page with the sheet open on `id` (or closed with `null`). */
const sheetHref = (
    location: Pick<Location, 'pathname' | 'search'>,
    param: string,
    id: string | null,
) => buildSearchParamsHref(location.pathname, location.search, {[param]: id});

export type SheetHandle = {
    /** The open record, or null. */
    id: string | null;
    href: (id: string) => string;
    /** A real link that opens the sheet in place: `<Pressable {...sheet.link(id)} />`. */
    link: (id: string) => SpaLinkProps;
    open: (id: string, options?: {replace?: boolean}) => void;
    close: () => void;
};

/** Opens, links and closes one sheet from anywhere on its page. */
export function useSheet(sheet: SheetDef): SheetHandle {
    const location = useLocation();
    const navigate = useNavigate();
    const id = new URLSearchParams(location.search).get(sheet.param);
    const open = useCallback(
        (next: string, {replace}: {replace?: boolean} = {}) => {
            navigate(sheetHref(location, sheet.param, next), {
                replace,
                state: stateWith(undefined, sheet.param),
            });
        },
        [location, navigate, sheet.param],
    );
    const close = useCallback(() => {
        // A sheet opened over this page goes back to it; a cold deep link replaces itself.
        if (openedInPlace(location, sheet.param)) navigate(-1);
        else navigate(sheetHref(location, sheet.param, null), {replace: true});
    }, [location, navigate, sheet.param]);
    return useMemo(
        () => ({
            id,
            href: (next: string) => sheetHref(location, sheet.param, next),
            link: (next: string) => ({
                href: sheetHref(location, sheet.param, next),
                onClick: spaLinkClickHandler(() => open(next)),
            }),
            open,
            close,
        }),
        [id, location, open, close, sheet.param],
    );
}

export type SheetHeader = {title?: string; subtitle?: ReactNode; actions?: ReactNode};
const SheetHeaderContext = createContext<((header: SheetHeader | null) => void) | null>(null);

/** A loaded sheet names itself and puts its actions in its header. */
export function useSheetHeader(header: SheetHeader | null) {
    const set = useContext(SheetHeaderContext);
    const {title, subtitle, actions} = header ?? {};
    useLayoutEffect(() => {
        set?.(header ? {title, subtitle, actions} : null);
        return () => set?.(null);
        // The header object is rebuilt on every render; its parts decide.
    }, [set, title, subtitle, actions]);
}

function SheetLayer({sheet, fallback}: {sheet: SheetDef; fallback: ReactNode}) {
    const handle = useSheet(sheet);
    // The sheet keeps its record while it slides away.
    const [shown, setShown] = useState(handle.id);
    useEffect(() => {
        if (handle.id) setShown(handle.id);
    }, [handle.id]);
    const [header, setHeader] = useState<SheetHeader | null>(null);
    const id = handle.id ?? shown;
    if (!id) return null;
    const Content = componentOf(sheet);
    const title = header?.title ?? sheet.title?.(id) ?? '';
    return (
        <SheetNavigation param={sheet.param}>
            <SheetHeaderContext value={setHeader}>
                <MobileHeaderProviders>
                    <SettingsLayerContext value={{label: title}}>
                        <DetailSheet
                            open={Boolean(handle.id)}
                            size={sheet.size}
                            title={title}
                            subtitle={header?.subtitle}
                            headerActions={header?.actions}
                            onClose={handle.close}
                            onExited={() => setShown(null)}
                        >
                            <Suspense fallback={fallback}>
                                <Content id={id} close={handle.close} />
                            </Suspense>
                        </DetailSheet>
                    </SettingsLayerContext>
                </MobileHeaderProviders>
            </SheetHeaderContext>
        </SheetNavigation>
    );
}

/** The kit's navigation and the shell's links inside a sheet follow `sheetNavigationOptions`. */
function SheetNavigation({param, children}: {param: string; children: ReactNode}) {
    const outer = useNavigation();
    const transform = useCallback(
        (href: string, options?: NavigateOptions) => sheetNavigationOptions(param, href, options),
        [param],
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

/** The location under the open sheets: the page they cover keeps its chrome. */
export const coveredBySheets = <T extends Pick<Location, 'search'>>(
    location: T,
    sheets: SheetDef[],
): T | null => {
    const params = new URLSearchParams(location.search);
    const open = sheets.filter((sheet) => params.has(sheet.param));
    if (!open.length) return null;
    for (const sheet of open) params.delete(sheet.param);
    const search = params.toString();
    return {...location, search: search ? `?${search}` : ''};
};

/**
 * Mounts every sheet the screen accepts. Each opens as its own overlay layer, so a sheet opened
 * from another stacks over it and closing it returns focus there.
 */
export function SheetHost({sheets, fallback}: {sheets: SheetDef[]; fallback: ReactNode}) {
    return (
        <>
            {sheets.map((sheet) => (
                <SheetLayer key={sheet.param} sheet={sheet} fallback={fallback} />
            ))}
        </>
    );
}
