import {isElement} from '../../lib/dom/guards';
import {hapticImpact} from '../../haptics/index';
import {useCallback, useEffect, useRef, useState} from 'react';
import type {RefObject, TouchEvent} from 'react';
import {useMediaQuery} from '../../lib/useMediaQuery';
import {isOutsideActiveOverlay} from '../../core/useOverlayLayer';

const TRIGGER_DISTANCE = 48;
const REFRESH_HEIGHT = 54;
const SCROLL_TOP_EPSILON = 1;

const BOUNDARY = '[data-pull-to-refresh]';
const BLOCKED_TARGET =
    'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], [draggable="true"], [inert]';

const ownsVerticalScroll = (element: Element) =>
    ['auto', 'scroll'].includes(getComputedStyle(element).overflowY);
const hasVerticalScroll = (element: Element) =>
    element.scrollHeight > element.clientHeight + SCROLL_TOP_EPSILON ||
    element.scrollTop > SCROLL_TOP_EPSILON;

const scrollOwner = (target: Element, boundary: HTMLElement): Element => {
    for (
        let element: Element | null = target;
        element && element !== boundary;
        element = element.parentElement
    ) {
        if (ownsVerticalScroll(element) && hasVerticalScroll(element)) return element;
    }
    let fallback: Element | null = null;
    for (let element: Element | null = boundary; element; element = element.parentElement) {
        if (!ownsVerticalScroll(element)) continue;
        if (hasVerticalScroll(element)) return element;
        fallback ??= element;
    }
    const documentScroller = document.scrollingElement;
    if (documentScroller && hasVerticalScroll(documentScroller)) return documentScroller;
    return fallback ?? documentScroller ?? boundary;
};

// A modal's downward swipe closes it, so a list inside one never pulls to refresh.
const pullIsBlocked = (boundary: Element) =>
    isOutsideActiveOverlay(boundary) ||
    Boolean(
        boundary.closest('[data-navigation-dragging], [data-menu-reveal], [aria-modal="true"]'),
    );

const canPullFrom = (target: EventTarget | null, boundary: HTMLElement): target is Element =>
    isElement(target) &&
    boundary.contains(target) &&
    target.closest(BOUNDARY) === boundary &&
    !target.closest(BLOCKED_TARGET) &&
    !pullIsBlocked(boundary) &&
    !document.getSelection()?.toString();

type PullGesture = {
    x: number;
    y: number;
    scroller: Element;
    /** Set once the pull moves down: the gesture is the list's, not the page's. */
    armed?: boolean;
    feltThreshold: boolean;
};

const reachedThreshold = (distance: number, feltThreshold: boolean) =>
    distance >= TRIGGER_DISTANCE && !feltThreshold;

const shouldRefresh = (gesture: PullGesture | null, distance: number, boundary: HTMLElement) =>
    gesture &&
    gesture.scroller.scrollTop <= SCROLL_TOP_EPSILON &&
    distance >= TRIGGER_DISTANCE &&
    !pullIsBlocked(boundary)
        ? gesture.armed
        : false;

const usePullDistance = (enabled: boolean, listRef: RefObject<HTMLElement | null>) => {
    const start = useRef<PullGesture | null>(null);
    const distanceRef = useRef(0);
    const [distance, setDistanceState] = useState(0);
    const setDistance = useCallback((next: number) => {
        distanceRef.current = next;
        setDistanceState(next);
    }, []);

    useEffect(() => {
        const list = listRef.current;
        if (!list || !enabled) return undefined;
        const move = (event: globalThis.TouchEvent) => {
            const gesture = start.current;
            if (!gesture) return;
            const touch = event.touches[0];
            const dx = touch ? touch.clientX - gesture.x : 0;
            const dy = touch ? touch.clientY - gesture.y : 0;
            if (
                event.touches.length !== 1 ||
                !event.cancelable ||
                event.defaultPrevented ||
                pullIsBlocked(list) ||
                gesture.scroller.scrollTop > SCROLL_TOP_EPSILON ||
                Math.abs(dx) > Math.abs(dy) ||
                (!gesture.armed && dy < 0)
            ) {
                start.current = null;
                setDistance(0);
                return;
            }
            if (!gesture.armed) {
                if (dy === 0) return;
                gesture.armed = true;
            }
            // React's touchmove listener is passive. Claim the pull before the browser scrolls.
            event.preventDefault();
            const next = Math.min(72, Math.max(0, dy * 0.6));
            if (reachedThreshold(next, gesture.feltThreshold)) {
                gesture.feltThreshold = true;
                hapticImpact('light');
            }
            setDistance(next);
        };
        list.addEventListener('touchmove', move, {passive: false});
        return () => list.removeEventListener('touchmove', move);
    }, [enabled, listRef, setDistance]);

    const reset = useCallback(() => {
        start.current = null;
        setDistance(0);
    }, [setDistance]);

    const onTouchStart = (event: TouchEvent<HTMLElement>) => {
        const {currentTarget, target, touches} = event;
        if (!enabled || touches.length !== 1 || !canPullFrom(target, currentTarget)) {
            reset();
            return;
        }
        const scroller = scrollOwner(target, currentTarget);
        if (currentTarget !== scroller && currentTarget.contains(scroller)) {
            reset();
            return;
        }
        const touch = touches[0];
        start.current =
            scroller.scrollTop <= SCROLL_TOP_EPSILON
                ? {
                      x: touch.clientX,
                      y: touch.clientY,
                      scroller,
                      feltThreshold: false,
                  }
                : null;
    };

    return {start, distance, distanceRef, setDistance, reset, onTouchStart};
};

type RefreshCycle = {requestSettled: boolean; animationFinished: boolean};

export const usePullRefreshGesture = (
    onRefresh: (() => Promise<unknown>) | undefined,
    listRef: RefObject<HTMLElement | null>,
) => {
    const enabled = Boolean(onRefresh);
    const {start, distance, distanceRef, setDistance, reset, onTouchStart} = usePullDistance(
        enabled,
        listRef,
    );
    const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
    const cycle = useRef<RefreshCycle | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    const finish = useCallback(
        (current: RefreshCycle) => {
            if (cycle.current !== current || !current.requestSettled || !current.animationFinished)
                return;
            cycle.current = null;
            setRefreshing(false);
            setDistance(0);
        },
        [setDistance],
    );
    const finishAnimation = useCallback(() => {
        const current = cycle.current;
        if (!current) return;
        current.animationFinished = true;
        finish(current);
    }, [finish]);

    useEffect(() => {
        if (reducedMotion) finishAnimation();
    }, [finishAnimation, reducedMotion]);
    useEffect(
        () => () => {
            cycle.current = null;
        },
        [],
    );

    useEffect(() => {
        if (enabled) return;
        cycle.current = null;
        setRefreshing(false);
        reset();
    }, [enabled, reset]);

    const release = (event: TouchEvent<HTMLElement>) => {
        const gesture = start.current;
        start.current = null;
        if (cycle.current) return;
        if (!onRefresh || !shouldRefresh(gesture, distanceRef.current, event.currentTarget)) {
            setDistance(0);
            return;
        }
        const current = {requestSettled: false, animationFinished: reducedMotion};
        cycle.current = current;
        setRefreshing(true);
        setDistance(REFRESH_HEIGHT);
        const settle = () => {
            current.requestSettled = true;
            finish(current);
        };
        try {
            onRefresh().then(settle, settle);
        } catch {
            settle();
        }
    };

    return {
        distance,
        progress: Math.min(distance / REFRESH_HEIGHT, 1),
        refreshing,
        finishAnimation,
        onTouchStart: (event: TouchEvent<HTMLElement>) => {
            if (!cycle.current) onTouchStart(event);
        },
        onTouchEnd: release,
        onTouchCancel: () => {
            if (!cycle.current) reset();
        },
    };
};
