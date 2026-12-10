import {createVelocityTracker, subscribeOverlayDepth} from '@duckbugio/glass-ui/internal';
import {isElement} from '@duckbugio/glass-ui';
import {type RefObject, useEffect, useLayoutEffect, useRef} from 'react';
import {useNavigate} from 'react-router';
import {isMobileNavigationBlocked, ownsHorizontalGesture} from './useIosBackSwipe';

/** The leading edge stays the system's and Back's. */
const EDGE_ZONE_PX = 24;
const INTENT_DISTANCE_PX = 10;
const HORIZONTAL_RATIO = 1.5;
const FLICK_VELOCITY = 450;
const FLICK_MIN_DISTANCE_PX = 32;
/** Past the last tab the page follows the finger at a third of its pace, as a scroller bounces. */
const RUBBER = 1 / 3;
const SETTLE = 'cubic-bezier(0.2, 0.9, 0.3, 1)';

type Tab = {id: string; href: string};

const content = () =>
    document.querySelector<HTMLElement>(
        '.dg-app-shell--mobile:not([data-back-underlay] *) .dg-app-shell__content',
    );

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Pages move and never fade: the native controls over a page (segments, a filter rail) follow a
 * transform in the same frame, but an opacity change reads as a repaint, so they would lag behind
 * the page and stay opaque while it faded.
 */
function place(element: HTMLElement, offset: number) {
    element.style.setProperty('transition', 'none');
    element.style.setProperty('transform', `translateX(${offset}px)`);
}

function release(element: HTMLElement) {
    element.style.removeProperty('transition');
    element.style.removeProperty('transform');
}

/**
 * Glides the page from where it is to rest with a CSS transition, whose events the native
 * controls placed over the page (segments, a filter rail) follow, as they follow any transition.
 */
function glide(element: HTMLElement, duration: number) {
    // The page's present pose is committed before the transition starts from it.
    element.getBoundingClientRect();
    element.style.setProperty('transition', `transform ${duration}ms ${SETTLE}`);
    element.style.setProperty('transform', 'translateX(0px)');
    const settled = {timer: undefined as ReturnType<typeof setTimeout> | undefined};
    const done = (event?: TransitionEvent) => {
        if (event && (event.target !== element || event.propertyName !== 'transform')) return;
        element.removeEventListener('transitionend', done);
        element.removeEventListener('transitioncancel', done);
        clearTimeout(settled.timer);
        release(element);
    };
    settled.timer = setTimeout(done, duration + 100);
    element.addEventListener('transitionend', done);
    element.addEventListener('transitioncancel', done);
}

/** The page springs back from where the finger left it. */
function settleBack(element: HTMLElement) {
    if (reduceMotion()) release(element);
    else glide(element, 320);
}

/**
 * The next tab's page arrives from where the finger left it: beside the old page's edge, as
 * the next page of a pager, and glides the rest of the way in. It is placed in the commit that
 * renders it (the hook's layout effect on the new tab), before that frame paints, so neither
 * page is ever drawn in the other's place; until then the old page stays under the finger.
 */
let arriving: {from: number; timer: ReturnType<typeof setTimeout>} | null = null;

function arrive() {
    const pending = arriving;
    arriving = null;
    if (!pending) return;
    clearTimeout(pending.timer);
    const host = content();
    if (!host) return;
    if (reduceMotion()) {
        release(host);
        return;
    }
    place(host, pending.from);
    glide(host, 380);
}

function enter(from: number) {
    if (arriving) clearTimeout(arriving.timer);
    // A navigation that never commits (blocked, the same tab) still settles.
    arriving = {from, timer: setTimeout(arrive, 500)};
}

type Tabs = {tabs: Tab[]; activeId: string | null; navigate: (href: string) => void};
type Start = {
    x: number;
    y: number;
    tracking: boolean;
    velocity: ReturnType<typeof createVelocityTracker>;
};

/** Whether the release reaches the tab beside: past a fifth of the width, or a flick toward it. */
const reaches = (dx: number, along: number) =>
    along > -150 &&
    (Math.abs(dx) >= innerWidth * 0.2 ||
        (Math.abs(dx) > FLICK_MIN_DISTANCE_PX && along > FLICK_VELOCITY));

function createTabSwipe(state: RefObject<Tabs>) {
    let start: Start | null = null;
    const neighbour = (direction: number) => {
        const {tabs, activeId} = state.current;
        const index = tabs.findIndex((tab) => tab.id === activeId);
        return index < 0 ? undefined : tabs[index + direction];
    };
    const cancel = () => {
        const element = content();
        if (start?.tracking && element) settleBack(element);
        start = null;
    };
    const begin = (event: TouchEvent) => {
        cancel();
        const touch = event.touches[0];
        if (event.touches.length !== 1 || !touch || touch.clientX <= EDGE_ZONE_PX) return;
        if (ownsHorizontalGesture(event.target) || isMobileNavigationBlocked()) return;
        const element = content();
        if (!element || !isElement(event.target) || !element.contains(event.target)) return;
        const velocity = createVelocityTracker();
        velocity.add(touch.clientX, event.timeStamp);
        start = {x: touch.clientX, y: touch.clientY, tracking: false, velocity};
    };
    const move = (event: TouchEvent) => {
        const touch = event.touches[0];
        if (!start || !touch) return;
        if (event.touches.length !== 1 || isMobileNavigationBlocked()) {
            cancel();
            return;
        }
        const dx = touch.clientX - start.x;
        const dy = Math.abs(touch.clientY - start.y);
        start.velocity.add(touch.clientX, event.timeStamp);
        if (!start.tracking) {
            if (Math.max(Math.abs(dx), dy) < INTENT_DISTANCE_PX) return;
            if (Math.abs(dx) <= dy * HORIZONTAL_RATIO) {
                start = null;
                return;
            }
            start.tracking = true;
        }
        const element = content();
        if (!element) return;
        place(element, neighbour(dx < 0 ? 1 : -1) ? dx : dx * RUBBER);
        if (event.cancelable) event.preventDefault();
    };
    const end = (event: TouchEvent) => {
        const from = start;
        start = null;
        const touch = event.changedTouches[0];
        const element = content();
        if (!from?.tracking || !touch || !element) return;
        const dx = touch.clientX - from.x;
        from.velocity.add(touch.clientX, event.timeStamp);
        const direction = dx < 0 ? 1 : -1;
        const target = neighbour(direction);
        const along = -direction * (from.velocity.velocity(event.timeStamp) ?? 0);
        if (!target || !reaches(dx, along)) {
            settleBack(element);
            return;
        }
        enter(direction * innerWidth + dx);
        state.current.navigate(target.href);
    };
    const reset = () => {
        start = null;
    };
    return {begin, move, end, cancel, reset};
}

/**
 * A horizontal swipe across a root screen moves to the tab beside it, as in Telegram: the page
 * follows the finger, and past a fifth of the width or on a flick the neighbour's page slides in.
 * Anything that owns horizontal motion itself (a scroller, a field, a slider, a selection) and the
 * leading edge keep their gestures.
 */
export function useTabSwipe(enabled: boolean, tabs: Tab[], activeId: string | null) {
    const navigate = useNavigate();
    const state = useRef<Tabs>({tabs, activeId, navigate});
    state.current = {tabs, activeId, navigate};
    // The new tab's page is in the DOM now and not yet painted: place it beside the old one's edge.
    useLayoutEffect(arrive, [activeId]);

    useEffect(() => {
        if (!enabled) return undefined;
        const swipe = createTabSwipe(state);
        document.addEventListener('touchstart', swipe.begin, {passive: true});
        document.addEventListener('touchmove', swipe.move, {passive: false});
        document.addEventListener('touchend', swipe.end, {passive: true});
        document.addEventListener('touchcancel', swipe.cancel, {passive: true});
        const releaseOverlay = subscribeOverlayDepth(swipe.cancel);
        return () => {
            document.removeEventListener('touchstart', swipe.begin);
            document.removeEventListener('touchmove', swipe.move);
            document.removeEventListener('touchend', swipe.end);
            document.removeEventListener('touchcancel', swipe.cancel);
            releaseOverlay();
            swipe.reset();
        };
    }, [enabled]);
}
