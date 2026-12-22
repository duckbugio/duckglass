import {type RefObject, useEffect, useRef} from 'react';
import {activeElementOf, focusFirst, htmlElementOf, trapTab} from './overlayFocus';
import {useOverlayReturnFocus} from './useOverlayReturnFocus';
import {
    overlapsControl,
    ownsNativePresentation,
    readSheetPresentation,
    samePresentationDocument,
} from './overlayPresentation';
import {restoreControlFocus} from '../native/restoreControlFocus';
import {observeOverlayDocument, overlayDocuments, syncOverlayDocuments} from './overlayDocuments';
import type {Layer, OverlayOptions} from './overlayTypes';

/**
 * What a layer does to the native controls behind it: hide them, keep them, or keep them dimmed
 * under its backdrop as a system sheet does (only controls its surface covers are hidden).
 */
export type {NativeBackground} from './overlayTypes';
const layers: Layer[] = [];
const pendingPresentations = new Set<symbol>();
const depthSubscribers = new Set<() => void>();
export const getOverlayDepth = () => layers.filter((layer) => !layer.notification).length;
export const hasPendingOverlay = () => pendingPresentations.size > 0;
export const hasModalOverlay = (trackingMenu = false) =>
    layers.some(
        (layer) =>
            layer.modal && (!trackingMenu || !layer.ref?.current?.querySelector('.dg-mobile-menu')),
    );
const topLayer = () => layers.findLast((layer) => !layer.passive);
export const isTopOverlaySurface = (element: HTMLElement) => topLayer()?.ref?.current === element;
export const isOutsideActiveOverlay = (element: Element) => {
    const layer = topLayer();
    return Boolean(layer && !layer.ref?.current?.contains(element));
};
export const isNotificationTarget = (target: Node) =>
    layers.some((layer) => layer.notification && layer.ref?.current?.contains(target));
/** The press is in a modal opened over this surface: it belongs there, not outside the surface. */
export const isInModalAbove = (surface: HTMLElement | null, target: Node) => {
    const own = layers.findIndex((layer) => layer.ref?.current === surface);
    return layers.some(
        (layer, index) =>
            own >= 0 && index > own && layer.modal && layer.ref?.current?.contains(target),
    );
};
const nativeOwner = (anchor: HTMLElement | null) =>
    layers.findLast((layer) => !layer.passive && layer.ref?.current?.contains(anchor));

export const getNativeOverlayPresentation = (anchor: HTMLElement) =>
    readSheetPresentation(anchor, layers);

const blocksControl = (
    anchor: HTMLElement | null,
    navigation: boolean,
    stack: Layer[],
    appearance = false,
) => {
    if (!anchor) return true;
    const owner = stack.findLast(
        (layer) =>
            !layer.passive &&
            (appearance
                ? ownsNativePresentation(layer.ref?.current, anchor)
                : layer.ref?.current?.contains(anchor)),
    );
    if (!appearance && owner && owner !== stack.findLast((layer) => !layer.passive)) return true;
    const ownerIndex = owner ? stack.indexOf(owner) : -1;
    if (
        stack.some(
            (layer, index) =>
                (!appearance || samePresentationDocument(layer, anchor)) &&
                (!appearance || layer.nativeBackground === 'hidden') &&
                ((layer.modal && index > ownerIndex) ||
                    (!appearance && navigation && !layer.passive)),
        )
    )
        return true;
    const bounds = anchor.getBoundingClientRect();
    return stack.some((layer, index) => {
        if (appearance && !samePresentationDocument(layer, anchor)) return false;
        if (appearance && layer.nativeBackground === 'visible') return false;
        // Earlier ordinary layers are behind this owner; notifications remain above it.
        if (owner && index <= ownerIndex && !layer.notification) return false;
        if (layer.anchor === anchor || layer.anchor?.contains(anchor)) return false;
        const root = layer.ref?.current;
        return root ? root.contains(anchor) || overlapsControl(root, bounds, appearance) : false;
    });
};

export const blocksNativeControl = (anchor: HTMLElement | null, navigation: boolean) =>
    blocksControl(anchor, navigation, layers);

/** Ignore stale activations from the background, including while a native sheet opens. */
export const isOverlayTriggerBlocked = (anchor: HTMLElement | null) =>
    hasPendingOverlay() || (hasModalOverlay() && blocksNativeControl(anchor, false));

export const obscuresNativeControl = (anchor: HTMLElement | null, navigation: boolean) => {
    // A new route's anchor is assigned after render; a reveal alone must not delay native mounting.
    return (
        layers.some((layer) => layer.nativeBackground !== 'visible') &&
        blocksControl(anchor, navigation, layers, true)
    );
};

/** A dimming layer's backdrop lies over this control (its surface does not: that obscures it). */
export const dimsNativeControl = (anchor: HTMLElement | null) => {
    if (!anchor) return false;
    const owner = layers.findLastIndex((layer) =>
        ownsNativePresentation(layer.ref?.current, anchor),
    );
    return layers.some(
        (layer, index) =>
            index > owner &&
            samePresentationDocument(layer, anchor) &&
            layer.nativeBackground === 'dimmed' &&
            !layer.passive &&
            !layer.notification,
    );
};

type NativeActivity = {
    anchor: HTMLElement;
    owner: Layer | undefined;
    kinds: Set<'picker' | 'search'>;
    previousFocus: Element | null;
};
const nativeActivities = new Map<symbol, NativeActivity>();
let nativeFocusGeneration = 0;

/** A new native action must cancel a pending handoff from the previous control. */
export const cancelNativeFocusHandoff = () => {
    nativeFocusGeneration += 1;
};

export const hasNativeOwnerActivity = (root: HTMLElement) =>
    [...nativeActivities.values()].some(
        (activity) => activity.anchor.isConnected && root.contains(activity.anchor),
    );

const restoreNativeOwnerFocus = (activity: NativeActivity) => {
    const generation = nativeFocusGeneration;
    requestAnimationFrame(() => {
        const root = activity.owner?.ref?.current;
        if (
            generation !== nativeFocusGeneration ||
            nativeActivities.size > 0 ||
            !root?.isConnected ||
            !activity.anchor.isConnected ||
            activity.owner !== topLayer() ||
            layers.some((layer) => layer.modal)
        )
            return;
        if (
            activeElementOf(root.ownerDocument) !== root.ownerDocument.body &&
            activeElementOf(root.ownerDocument) !== activity.previousFocus
        )
            return;
        if (!root.hasAttribute('tabindex')) root.tabIndex = -1;
        root.focus({preventScroll: true});
    });
};

export const setNativeOverlayActivity = (
    token: symbol,
    anchor: HTMLElement | null,
    kind: 'picker' | 'search',
    active: boolean,
) => {
    const current = nativeActivities.get(token);
    if (!active) {
        if (!current?.kinds.has(kind)) return;
        cancelNativeFocusHandoff();
        current.kinds.delete(kind);
        if (current.kinds.size) return;
        nativeActivities.delete(token);
        restoreNativeOwnerFocus(current);
        return;
    }
    if (!anchor?.isConnected || blocksNativeControl(anchor, false)) return;
    cancelNativeFocusHandoff();
    const activity = current ?? {
        anchor,
        owner: nativeOwner(anchor),
        kinds: new Set<'picker' | 'search'>(),
        previousFocus: activeElementOf(anchor.ownerDocument),
    };
    activity.kinds.add(kind);
    nativeActivities.set(token, activity);
};

/** Disposing or blocking a surface releases ownership without moving focus. */
export const releaseNativeOverlayActivity = (token: symbol) => {
    if (nativeActivities.delete(token)) cancelNativeFocusHandoff();
};

export const dismissNativeOutsideOverlays = (anchor: HTMLElement | null) => {
    for (const layer of [...layers].reverse()) {
        if (layer.modal) break;
        if (
            layer.anchor === anchor ||
            (anchor && (layer.anchor?.contains(anchor) || layer.ref?.current?.contains(anchor)))
        )
            continue;
        layer.close(false);
    }
};
export const subscribeOverlayDepth = (callback: () => void) => {
    depthSubscribers.add(callback);
    return () => {
        depthSubscribers.delete(callback);
    };
};
const publishDepth = () => {
    depthSubscribers.forEach((callback) => callback());
};
/** Reserve navigation while a modal acquires its document, without changing glass appearance. */
export const beginOverlayPresentation = () => {
    const intent = Symbol('overlay-presentation');
    pendingPresentations.add(intent);
    publishDepth();
    return () => {
        pendingPresentations.delete(intent);
        publishDepth();
    };
};
let geometryFrame: number | null = null;
const invalidateGeometry = () => {
    if (geometryFrame !== null) return;
    geometryFrame = requestAnimationFrame(() => {
        geometryFrame = null;
        if (layers.length) publishDepth();
    });
};
const layerDocuments = () => overlayDocuments(layers.map((layer) => layer.ref?.current));
const syncBackground = () => {
    const modalIndex = layers.findLastIndex((layer) => layer.modal);
    const surfaces = layers
        .filter((layer, index) => layer.notification || index >= modalIndex)
        .map((layer) => layer.ref?.current)
        .filter((root): root is HTMLElement => Boolean(root));
    syncOverlayDocuments(
        layerDocuments(),
        modalIndex < 0 ? undefined : surfaces,
        layers.some((layer) => layer.lockScroll),
    );
};
const ownedRoots = (layer: Layer) =>
    layers
        .filter((entry, index) =>
            layer.notification
                ? entry === layer
                : entry.notification || index >= layers.indexOf(layer),
        )
        .map((entry) => entry.ref?.current)
        .filter((root): root is HTMLElement => Boolean(root));
const isTopModal = (layer: Layer) => layers.filter((entry) => entry.modal).at(-1) === layer;
const ownsFocus = (layer: Layer) =>
    ownedRoots(layer).some((root) => root.contains(activeElementOf(root.ownerDocument)));
const rebaseReturnFocus = (layer: Layer, root: HTMLElement | null | undefined) => {
    // Preserve the opener chain when multiple modal portals disappear in one commit.
    for (const descendant of layers.slice(layers.indexOf(layer) + 1)) {
        const target = descendant.returnFocus;
        if (target && (!target.isConnected || root?.contains(target)))
            descendant.returnFocus = layer.returnFocus;
    }
};
const shouldRestoreLayerFocus = (
    layer: Layer,
    root: HTMLElement | null | undefined,
    restore: boolean | (() => boolean),
) => {
    const enabled = typeof restore === 'function' ? restore() : restore;
    if (enabled) rebaseReturnFocus(layer, root);
    const hadFocus =
        ownsFocus(layer) ||
        (root?.ownerDocument.activeElement === root?.ownerDocument.body &&
            root?.contains(layer.lastFocused));
    return (
        enabled &&
        (layer.modal ? isTopModal(layer) : (layer.notification || topLayer() === layer) && hadFocus)
    );
};
const restoreLayerFocus = (layer: Layer) => {
    const activeModal = layers.findLast((entry) => entry.modal);
    const target = layer.returnFocus;
    if (
        layer.notification &&
        activeModal &&
        (!target?.isConnected || !ownedRoots(activeModal).some((node) => node.contains(target)))
    )
        focusFirst(activeModal.ref?.current);
    else restoreControlFocus(target);
};
type LayerOptions = {
    onClose: (restoreFocus?: boolean) => void;
    dismissible: boolean;
    restoreFocus: boolean | (() => boolean);
    canCloseOnEscape?: () => boolean;
};

const listenToLayer = (layer: Layer, options: RefObject<LayerOptions>) => {
    const documents = layerDocuments();
    const keydown = (event: KeyboardEvent) => {
        if (event.defaultPrevented) return;
        if (event.key === 'Escape' && topLayer() === layer) {
            if (layer.ref?.current && hasNativeOwnerActivity(layer.ref.current)) return;
            if (options.current.canCloseOnEscape?.() === false) return;
            event.preventDefault();
            if (options.current.dismissible) options.current.onClose();
        }
        if (event.key === 'Tab' && layer.modal && isTopModal(layer))
            trapTab(event, ownedRoots(layer), layer.ref?.current);
    };
    const focusin = (event: FocusEvent) => {
        Object.assign(layer, {lastFocused: event.target});
        if (
            layer.modal &&
            isTopModal(layer) &&
            !ownedRoots(layer).some((root) => root.contains(event.target as Node))
        )
            focusFirst(layer.ref?.current);
    };
    for (const owner of documents) {
        owner.addEventListener('keydown', keydown);
        owner.addEventListener('focusin', focusin);
    }
    return () => {
        for (const owner of documents) {
            owner.removeEventListener('keydown', keydown);
            owner.removeEventListener('focusin', focusin);
        }
    };
};

const useOverlayAutofocus = (
    open: boolean,
    autoFocus: boolean,
    ref?: RefObject<HTMLElement | null>,
) => {
    useEffect(() => {
        if (!open || !autoFocus) return undefined;
        const frame = requestAnimationFrame(() => {
            const layer = layers.findLast((entry) => entry.ref === ref);
            if (layer && topLayer() === layer && !ownsFocus(layer)) focusFirst(layer.ref?.current);
        });
        return () => cancelAnimationFrame(frame);
    }, [open, autoFocus, ref]);
};

/** One stable stack for modal focus, nested portals and Escape dismissal. */
export function useOverlayLayer({
    open,
    onClose,
    ref,
    modal = false,
    nativeBackground = 'hidden',
    dismissible = true,
    lockScroll = modal,
    autoFocus = modal,
    restoreFocus = modal,
    returnFocusTarget,
    anchor,
    canCloseOnEscape,
    passive = false,
    notification = false,
}: OverlayOptions) {
    const {
        entry: focusEntry,
        capture: captureFocus,
        opening,
    } = useOverlayReturnFocus(
        open,
        topLayer()?.ref?.current?.ownerDocument ?? anchor?.ownerDocument,
    );
    const latest = useRef({onClose, dismissible, autoFocus, restoreFocus, canCloseOnEscape});
    latest.current = {onClose, dismissible, autoFocus, restoreFocus, canCloseOnEscape};
    useOverlayAutofocus(open, autoFocus, ref);
    useEffect(() => {
        if (!open) return undefined;
        const root = ref?.current;
        const captured = focusEntry.current;
        let previousFocus =
            opening.current.target ?? htmlElementOf(activeElementOf(root?.ownerDocument));
        if (captured && captured.root === root) previousFocus = captured.target;
        const layer = {
            ref,
            modal,
            nativeBackground,
            passive,
            notification,
            lockScroll,
            anchor,
            returnFocus: returnFocusTarget === undefined ? previousFocus : returnFocusTarget,
            lastFocused: activeElementOf(root?.ownerDocument),
            close: (restore?: boolean) => latest.current.onClose(restore),
        };
        layers.push(layer);
        syncBackground();
        publishDepth();
        const stopObserving = observeOverlayDocument(root, invalidateGeometry);
        const stopInteractions = listenToLayer(layer, latest);
        return () => {
            stopObserving();
            stopInteractions();
            const shouldRestore = shouldRestoreLayerFocus(layer, root, latest.current.restoreFocus);
            for (const [token, activity] of nativeActivities) {
                if (activity.owner === layer) releaseNativeOverlayActivity(token);
            }
            layers.splice(layers.indexOf(layer), 1);
            syncBackground();
            publishDepth();
            if (shouldRestore) restoreLayerFocus(layer);
        };
    }, [
        open,
        ref,
        modal,
        nativeBackground,
        lockScroll,
        anchor,
        passive,
        notification,
        focusEntry,
        opening,
    ]);
    return captureFocus;
}
