import {
    createVelocityTracker,
    hasModalOverlay,
    hasPendingOverlay,
    isTopOverlaySurface,
    subscribeOverlayDepth,
} from '@duckbugio/glass-ui/internal';
import {useEffect, useRef} from 'react';
import {type EdgeSwipe, onInput} from '@duckbugio/glass-native';
import {isTauri} from '@tauri-apps/api/core';

const EDGE_ZONE_PX = 24;
const INTENT_DISTANCE_PX = 8;
const HORIZONTAL_RATIO = 1.5;
// Release velocities in px/s along the gesture, measured over the last 100ms like UIKit.
const FLICK_VELOCITY = 400;
const REVERSAL_VELOCITY = -150;
const FLICK_MIN_DISTANCE_PX = 24;

type GestureOptions = {
    resetKey?: string;
    edgeOnly?: boolean;
    menuOpen?: boolean;
    travelWidth?: number;
    owner?: () => HTMLElement | null;
    onProgress?: (distance: number) => void;
    onFinish?: (complete: boolean) => void;
};

export const isMobileNavigationBlocked = (
    trackingMenu = false,
    owner?: () => HTMLElement | null,
) => {
    if (hasPendingOverlay()) return true;
    if (owner) {
        const surface = owner();
        return !surface || !isTopOverlaySurface(surface);
    }
    if (hasModalOverlay(trackingMenu)) return true;
    return [...document.querySelectorAll('[aria-modal="true"]')].some(
        (layer) => !trackingMenu || !layer.querySelector('.dg-mobile-menu'),
    );
};

export const ownsHorizontalGesture = (target: EventTarget | null) => {
    if ((target as Node | null)?.nodeType !== 1) return false;
    const element = target as Element;
    if (
        element.closest(
            'input, textarea, select, [contenteditable="true"], [role="slider"], [draggable="true"]',
        )
    )
        return true;
    for (let node: Element | null = element; node; node = node.parentElement) {
        const {overflowX} = (node.ownerDocument.defaultView ?? window).getComputedStyle(node);
        if (
            (overflowX === 'auto' || overflowX === 'scroll') &&
            node.scrollWidth > node.clientWidth + 1
        ) {
            // A scroller marked `data-yields-back-swipe` (a board) at its leading edge yields a
            // rightward navigation gesture. Position is captured at touch-start, so a later
            // scroll cannot transfer ownership.
            if (node.hasAttribute('data-yields-back-swipe') && node.scrollLeft <= 1) continue;
            return true;
        }
    }
    return Boolean(element.ownerDocument.getSelection()?.toString());
};

type GesturePoint = {x: number; y: number; time: number};
type EdgeStart = GesturePoint & {
    tracking: boolean;
    closing: boolean;
    velocity: ReturnType<typeof createVelocityTracker>;
};
type EdgeCallbacks = {onBack: () => void} & GestureOptions;

/** The finger's latest motion decides: a flick commits early, a reversal cancels late. */
const releaseCompletes = (from: EdgeStart, point: GesturePoint, travelWidth: number) => {
    const direction = from.closing ? -1 : 1;
    const dx = (point.x - from.x) * direction;
    const dy = Math.abs(point.y - from.y);
    from.velocity.add(point.x, point.time);
    // Input without usable timestamps falls back to the whole gesture's average speed.
    const measured =
        from.velocity.velocity(point.time) ??
        ((point.x - from.x) / Math.max(1, point.time - from.time)) * 1000;
    const velocity = measured * direction;
    if (dx <= dy * HORIZONTAL_RATIO || velocity <= REVERSAL_VELOCITY) return false;
    return dx >= travelWidth * 0.2 || (dx > FLICK_MIN_DISTANCE_PX && velocity > FLICK_VELOCITY);
};

const finishEdgeGesture = (
    from: EdgeStart | null,
    point: GesturePoint,
    callbacks: EdgeCallbacks,
) => {
    if (!from) return;
    if (
        isMobileNavigationBlocked(from.tracking && Boolean(callbacks.onProgress), callbacks.owner)
    ) {
        if (from.tracking) callbacks.onFinish?.(from.closing);
        return;
    }
    const complete = releaseCompletes(
        from,
        point,
        callbacks.travelWidth ?? Math.min(360, innerWidth * 0.8),
    );
    if (from.tracking && callbacks.onFinish)
        callbacks.onFinish(from.closing ? !complete : complete);
    else if (complete) callbacks.onBack();
};

const createEdgeGesture = (callbacks: () => EdgeCallbacks) => {
    let start: EdgeStart | null = null;
    const abandon = (open: boolean) => {
        if (start?.tracking) callbacks().onFinish?.(open);
        start = null;
    };
    const cancel = () => abandon(start?.closing ?? false);
    const reset = () => abandon(false);
    const begin = (point: GesturePoint) => {
        cancel();
        const closing = Boolean(callbacks().menuOpen);
        if (!isMobileNavigationBlocked(closing, callbacks().owner)) {
            const velocity = createVelocityTracker();
            velocity.add(point.x, point.time);
            start = {...point, tracking: false, closing, velocity};
        }
    };
    const move = (point: GesturePoint) => {
        if (!start) return false;
        if (
            isMobileNavigationBlocked(
                (start.tracking || start.closing) && Boolean(callbacks().onProgress),
                callbacks().owner,
            )
        ) {
            cancel();
            return false;
        }
        const dx = (point.x - start.x) * (start.closing ? -1 : 1);
        const dy = Math.abs(point.y - start.y);
        start.velocity.add(point.x, point.time);
        if (!start.tracking) {
            if (Math.max(Math.abs(dx), dy) < INTENT_DISTANCE_PX) return false;
            if (dx <= 0 || dx <= dy * HORIZONTAL_RATIO) {
                cancel();
                return false;
            }
            start.tracking = true;
        }
        const width = callbacks().travelWidth ?? Math.min(360, innerWidth * 0.8);
        callbacks().onProgress?.(Math.max(0, start.closing ? width - dx : dx));
        return true;
    };
    const end = (point: GesturePoint) => {
        const from = start;
        start = null;
        finishEdgeGesture(from, point, callbacks());
    };
    const interrupt = () => {
        if (
            start &&
            isMobileNavigationBlocked(
                (start.tracking || start.closing) && Boolean(callbacks().onProgress),
                callbacks().owner,
            )
        )
            cancel();
    };
    return {begin, move, end, cancel, reset, interrupt};
};

type EdgeController = ReturnType<typeof createEdgeGesture>;
const touchPoint = (touch: Touch, event: TouchEvent) => ({
    x: touch.clientX,
    y: touch.clientY,
    time: event.timeStamp,
});
const subscribeTouches = (controller: EdgeController, options: () => EdgeCallbacks) => {
    const document = options().owner?.()?.ownerDocument ?? globalThis.document;
    const window = document.defaultView ?? globalThis.window;
    const onStart = (event: TouchEvent) => {
        controller.cancel();
        if (event.touches.length !== 1 || ownsHorizontalGesture(event.target)) return;
        const owner = options().owner?.();
        const target = event.target as Node | null;
        if (owner && (!target?.nodeType || !owner.contains(target))) return;
        const touch = event.touches[0];
        if (options().edgeOnly === false || touch.clientX <= EDGE_ZONE_PX)
            controller.begin(touchPoint(touch, event));
    };
    const onMove = (event: TouchEvent) => {
        if (event.touches.length !== 1) {
            controller.cancel();
            return;
        }
        if (controller.move(touchPoint(event.touches[0], event)) && event.cancelable)
            event.preventDefault();
    };
    const onEnd = (event: TouchEvent) => {
        if (event.changedTouches[0]) controller.end(touchPoint(event.changedTouches[0], event));
        else controller.cancel();
    };
    document.addEventListener('touchstart', onStart, {passive: true});
    document.addEventListener('touchmove', onMove, {passive: false});
    document.addEventListener('touchend', onEnd, {passive: true});
    document.addEventListener('touchcancel', controller.cancel, {passive: true});
    window.addEventListener('blur', controller.cancel);
    window.addEventListener('pagehide', controller.cancel);
    document.addEventListener('visibilitychange', controller.cancel);
    return () => {
        document.removeEventListener('touchstart', onStart);
        document.removeEventListener('touchmove', onMove);
        document.removeEventListener('touchend', onEnd);
        document.removeEventListener('touchcancel', controller.cancel);
        window.removeEventListener('blur', controller.cancel);
        window.removeEventListener('pagehide', controller.cancel);
        document.removeEventListener('visibilitychange', controller.cancel);
    };
};

const subscribeNativeEdge = (controller: EdgeController, epoch?: string) => {
    let alive = true;
    let gestureID: string | undefined;
    const handle = (event: EdgeSwipe) => {
        if (event.epoch !== epoch) return;
        if (event.phase === 'began') {
            gestureID = event.gestureId;
            controller.begin(event);
        } else if (event.gestureId === gestureID) {
            if (event.phase === 'changed') controller.move(event);
            else {
                gestureID = undefined;
                if (event.phase === 'ended') controller.end(event);
                else controller.cancel();
            }
        }
    };
    const listening = isTauri()
        ? onInput((event) => {
              if (alive && event.type === 'edgeSwipe') handle(event);
          }).catch(() => undefined)
        : Promise.resolve(undefined);
    return () => {
        alive = false;
        listening.then((unlisten) => unlisten?.());
    };
};

/** Edge navigation claims horizontal intent only after scrolling owners have declined it. */
export function useIosBackSwipe(
    enabled: boolean,
    onBack: () => void,
    options: GestureOptions = {},
): void {
    const callbacks = useRef({onBack, ...options});
    callbacks.current = {onBack, ...options};
    const resetKey = options.resetKey;

    useEffect(() => {
        if (!enabled) return undefined;
        const controller = createEdgeGesture(() => callbacks.current);
        const releaseTouches = subscribeTouches(controller, () => callbacks.current);
        const releaseNative = subscribeNativeEdge(controller, resetKey);
        const releasePresentation = subscribeOverlayDepth(controller.interrupt);
        return () => {
            controller.reset();
            releaseTouches();
            releaseNative();
            releasePresentation();
        };
    }, [enabled, resetKey]);
}
