import {
    type RefObject,
    createContext,
    useContext,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import {type MountOptions, type NavigationItem, getCapabilities} from '@duckbugio/glass-native';
import {useLiquidGlass} from '../appearance/index';
import {useNativeChromeScope} from '../page/NativeGlassScope';
import {isTauriShell} from '../platform/isTauriShell';
import {rasterizeNativeControlPoster} from './nativeControlArtwork';
import {useNativeGlassSurface} from './useNativeGlassSurface';

type Presentation = 'buttons' | 'header' | 'filterRail' | 'segmented';
type Item = {
    item: NavigationItem;
    anchor: RefObject<HTMLElement | null>;
    current: RefObject<MountOptions>;
    /** An explicit place in its group; equal places fall back to document order. */
    order: number;
};

const empty: readonly Item[] = [];

function compareAnchors(a: Item, b: Item) {
    if (a.order !== b.order) return a.order - b.order;
    const first = a.anchor.current;
    const second = b.anchor.current;
    if (!first || !second || first === second) return 0;
    const position = first.compareDocumentPosition(second);
    // The DOM can combine the direction flag with containment. Disconnected
    // anchors have no meaningful order, including their implementation-specific flags.
    switch (position) {
        case Node.DOCUMENT_POSITION_FOLLOWING:
        case Node.DOCUMENT_POSITION_FOLLOWING + Node.DOCUMENT_POSITION_CONTAINED_BY:
            return -1;
        case Node.DOCUMENT_POSITION_PRECEDING:
        case Node.DOCUMENT_POSITION_PRECEDING + Node.DOCUMENT_POSITION_CONTAINS:
            return 1;
        default:
            return 0;
    }
}

export function createNativeSemanticSurface(presentation: Presentation) {
    const items = new Map<string, Item>();
    const listeners = new Set<() => void>();
    let ordered = empty;
    let active = false;
    let surfaceId: string | undefined;
    const notify = () => listeners.forEach((listener) => listener());
    const syncOrder = () => {
        const next = [...items.values()].sort(compareAnchors);
        if (
            next.length === ordered.length &&
            next.every((entry, index) => entry === ordered[index])
        )
            return;
        ordered = next;
        notify();
    };
    return {
        presentation,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        items: () => ordered,
        active: () => active,
        id: () => surfaceId,
        setActive(value: boolean) {
            if (active === value) return;
            active = value;
            notify();
        },
        setId(value: string | undefined) {
            if (surfaceId === value) return;
            surfaceId = value;
            notify();
        },
        replace(id: string, entry?: Item) {
            if (entry) items.set(id, entry);
            else items.delete(id);
            syncOrder();
        },
        syncOrder,
    };
}

type Surface = ReturnType<typeof createNativeSemanticSurface>;
export const NativeSemanticSurfaceContext = createContext<Surface | null>(null);
export const NativeSemanticActionGroupContext = createContext<string | undefined>(undefined);
/**
 * The place of an action in a group whose parts mount from different components: portals
 * insert in mount order, so document order alone changes when a page is opened again.
 */
export const NativeSemanticOrderContext = createContext(0);
export const NativeSemanticArtworkContext = createContext<{poster: string; size: number} | null>(
    null,
);
export const NativeSemanticPlacementContext =
    createContext<NavigationItem['placement']>('trailing');

export function useNativeHeaderSurfaceId() {
    return `${useNativeChromeScope()}dg-header-chrome`;
}

const noSubscribe = () => () => {};
const disabled = () => false;
const noItems = () => empty;
const noId = () => undefined;

/** The shared sheet remains the disclosure owner when a native rail lays out its triggers. */
export function useNativeFilterRail() {
    const context = useContext(NativeSemanticSurfaceContext);
    const rail = context?.presentation === 'filterRail' ? context : null;
    return useSurfaceActive(rail);
}

function useSurfaceActive(surface: Surface | null) {
    return useSyncExternalStore(
        surface?.subscribe ?? noSubscribe,
        surface?.active ?? disabled,
        disabled,
    );
}

export function useNativeSemanticSurfaceId(surface: Surface | null) {
    return useSyncExternalStore(surface?.subscribe ?? noSubscribe, surface?.id ?? noId, noId);
}

function itemSurface(candidate: Surface | null, anchor: HTMLElement | null, rail: boolean) {
    if (!candidate || (candidate.presentation === 'filterRail' && !rail)) return null;
    const marker = `[data-native-semantic-surface="${candidate.presentation}"]`;
    return !anchor || anchor.closest(marker) ? candidate : null;
}

function useNativeSemanticArtwork(
    enabled: boolean,
    anchor: RefObject<HTMLElement | null>,
    current: RefObject<MountOptions>,
) {
    const artwork = useContext(NativeSemanticArtworkContext);
    const poster = artwork?.poster;
    const {getItemImage, items} = current.current;
    const source = poster ?? (getItemImage ? items[0].symbol : undefined);
    const [raster, setRaster] = useState<{source: string; image?: string}>();
    useLayoutEffect(() => {
        const element = anchor.current;
        if (!enabled || !source || !element) return undefined;
        let mounted = true;
        const settle = (image?: string) => {
            if (mounted) setRaster({source, image});
        };
        const read = () =>
            poster
                ? rasterizeNativeControlPoster(poster)
                : getItemImage?.(element, current.current.items[0]);
        Promise.resolve()
            .then(read)
            .then(settle, () => settle());
        return () => {
            mounted = false;
        };
    }, [anchor, current, enabled, getItemImage, poster, source]);
    const image = raster?.source === source ? raster?.image : undefined;
    return {
        pending: Boolean(enabled && source && raster?.source !== source),
        model: image
            ? {
                  image,
                  imageTemplate: items[0].imageTemplate ?? true,
                  iconSize: artwork?.size ?? items[0].iconSize,
              }
            : null,
    };
}

function semanticItemId(id: string, localId: string, presentation?: Presentation) {
    if (presentation !== 'header') return id;
    if (id.endsWith('dg-header-menu')) return 'menu';
    // Trailing actions can have the same slot on different pages. A delayed tap
    // from the previous control must never reach the newly mounted action.
    return id.includes('dg-header-') ? localId : id;
}

export function useNativeSemanticItem(
    anchor: RefObject<HTMLElement | null>,
    options: MountOptions,
    enabled: boolean,
    rail = false,
) {
    const localId = useId();
    const surface = itemSurface(useContext(NativeSemanticSurfaceContext), anchor.current, rail);
    const placement = useContext(NativeSemanticPlacementContext);
    const glassGroup = useContext(NativeSemanticActionGroupContext);
    const order = useContext(NativeSemanticOrderContext);
    const surfaceId = useNativeSemanticSurfaceId(surface);
    const grouped = Boolean(surfaceId);
    const active = useSurfaceActive(surface);
    const current = useRef(options);
    current.current = options;
    const source = options.items[0];
    const id = semanticItemId(options.id, localId, surface?.presentation);
    const eligible = grouped && enabled;
    const picker = surface?.presentation === 'filterRail' ? undefined : source.picker;
    const artwork = useNativeSemanticArtwork(eligible, anchor, current);
    const registered = eligible && !artwork.pending;
    const model = registered
        ? JSON.stringify({
              ...source,
              id,
              placement: source.placement ?? placement,
              glassGroup,
              picker,
              ...artwork.model,
          })
        : '';
    useLayoutEffect(() => {
        const owner = registered && itemSurface(surface, anchor.current, rail);
        if (!owner) return;
        owner.replace(id, {item: JSON.parse(model) as NavigationItem, anchor, current, order});
    }, [registered, surface, model, id, anchor, rail, order]);
    useLayoutEffect(
        () => (surface && registered ? () => surface.replace(id) : undefined),
        [registered, surface, id],
    );
    return {active: registered && active, grouped, itemId: id, surfaceId};
}

/** Use the existing individual surface outside a registered group. */
export function useNativeControlPresentation(
    anchor: RefObject<HTMLElement | null>,
    options: MountOptions,
    enabled: boolean,
    rail?: boolean,
) {
    const semantic = useNativeSemanticItem(anchor, options, enabled, rail);
    const individual = useNativeGlassSurface(anchor, options, enabled && !semantic.grouped);
    const active = semantic.active || (!semantic.grouped && individual);
    const surfaceId = semantic.surfaceId ?? options.id;
    const itemId = semantic.grouped ? semantic.itemId : options.items[0].id;
    return {
        active,
        surfaceId,
        itemId,
        native: {
            'data-native-glass-item': itemId,
            'data-native-glass-surface': surfaceId,
            'data-native-glass-active': active ? true : undefined,
            inert: active ? true : undefined,
        },
    };
}

function useCompleteSurface(
    anchor: RefObject<HTMLElement | null>,
    surface: Surface | null,
    items: readonly Item[],
    enabled: boolean,
) {
    const [complete, setComplete] = useState(false);
    useLayoutEffect(() => {
        const root = anchor.current;
        if (!enabled || !root) return undefined;
        const check = () => {
            const registered = surface?.items() ?? items;
            const supportedControls = registered.flatMap(({anchor: control}) =>
                control.current ? [control.current] : [],
            );
            const controls = root.querySelectorAll(
                'button, summary, input, select, textarea, [href], [role="button"]',
            );
            setComplete(
                Array.from(controls).every(
                    (control) =>
                        supportedControls.some((item) => item.contains(control)) ||
                        Boolean(
                            control.closest(
                                '[hidden], [aria-hidden="true"], [data-native-semantic-fallback]',
                            ),
                        ),
                ),
            );
        };
        check();
        const observer = new MutationObserver((records) => {
            if (records.some(({type}) => type === 'childList')) surface?.syncOrder();
            check();
        });
        observer.observe(root, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['hidden', 'aria-hidden'],
        });
        return () => observer.disconnect();
    }, [anchor, enabled, items, surface]);
    return complete;
}

function useSurfaceOptions(
    id: string,
    presentation: Presentation,
    header: MountOptions['header'],
    items: readonly Item[],
) {
    return useMemo<MountOptions>(() => {
        const byId = new Map(items.map((entry) => [entry.item.id, entry]));
        const dispatch = <Event extends {itemId: string}>(
            event: Event,
            handle: (options: MountOptions, event: Event) => void,
        ) => {
            const entry = byId.get(event.itemId);
            if (entry?.anchor.current?.isConnected) {
                const owner = entry.current.current;
                handle(owner, {...event, itemId: owner.items[0].id});
            }
        };
        return {
            id,
            presentation,
            compact: presentation === 'buttons' ? true : undefined,
            header,
            // Segments keep the system's neutral thumb; only the filter rail marks in its accent.
            selectedTintToken:
                presentation === 'filterRail' ? '--dg-filter-rail-accent' : undefined,
            items: items.map(({item}) => item),
            onAction: (event) => dispatch(event, (owner, input) => owner.onAction(input)),
            onPickerChange: (event) =>
                dispatch(event, (owner, input) => owner.onPickerChange?.(input)),
            onPickerQuery: (event) =>
                dispatch(event, (owner, input) => owner.onPickerQuery?.(input)),
            onPickerOpenChange: (event) =>
                dispatch(event, (owner, input) => owner.onPickerOpenChange?.(input)),
            onSearchChange: (event) =>
                dispatch(event, (owner, input) => owner.onSearchChange?.(input)),
            onSearchFocusChange: (event) =>
                dispatch(event, (owner, input) => owner.onSearchFocusChange?.(input)),
        };
    }, [header, id, items, presentation]);
}

function useSurfaceCapability(presentation: Presentation, allowed: boolean) {
    const [supported, setSupported] = useState(false);
    useLayoutEffect(() => {
        if (!allowed || !isTauriShell()) return undefined;
        let live = true;
        getCapabilities()
            .then((capabilities) => {
                if (live)
                    setSupported(presentation === 'buttons' || Boolean(capabilities[presentation]));
            })
            .catch(() => undefined);
        return () => {
            live = false;
        };
    }, [presentation, allowed]);
    return supported;
}

function useSurfaceItems(surface: Surface | null) {
    return useSyncExternalStore(
        surface?.subscribe ?? noSubscribe,
        surface?.items ?? noItems,
        noItems,
    );
}

export function useNativeSemanticSurface(
    anchor: RefObject<HTMLElement | null>,
    surface: Surface | null,
    id: string,
    header?: MountOptions['header'],
    allowed = true,
) {
    const presentation = surface?.presentation ?? 'header';
    const supported = useSurfaceCapability(presentation, Boolean(surface) && allowed);
    const glass = useLiquidGlass();
    const enabled = Boolean(surface && allowed && supported && glass);
    useLayoutEffect(() => {
        surface?.setId(enabled ? id : undefined);
        return () => surface?.setId(undefined);
    }, [surface, enabled, id]);
    const items = useSurfaceItems(surface);
    const complete = useCompleteSurface(anchor, surface, items, enabled);
    const ready = enabled && complete;
    const options = useSurfaceOptions(id, presentation, header, items);
    const active = useNativeGlassSurface(
        anchor,
        options,
        ready && (presentation === 'header' || items.length > 0),
    );
    const isActive = ready && active;
    useLayoutEffect(() => {
        surface?.setActive(isActive);
        return () => surface?.setActive(false);
    }, [surface, isActive]);
    return isActive;
}
