import {declareMotionProperties, syncNavigationPresentation} from '@duckbugio/glass-native';
import {
    type SurfaceDriver,
    createSurfaceDriver,
    prefersReducedMotion,
    subscribeOverlayDepth,
} from '@duckbugio/glass-ui/internal';
import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';

/**
 * The previous screen a page renders under itself, if any, uncovered by the swipe: a strip at the
 * leading edge as wide as the page has moved, so the screen (native controls included, through
 * `data-native-clip`) shows only where the page has left. Its stage carries the parallax.
 */
const underlayElement = (surface?: HTMLElement | null) =>
    (surface?.ownerDocument ?? document).querySelector<HTMLElement>('[data-back-underlay]');
const underlayStage = (underlay: HTMLElement) =>
    underlay.querySelector<HTMLElement>('[data-back-underlay-stage]');
const widthOf = (surface?: HTMLElement | null) =>
    (surface?.ownerDocument.defaultView ?? window).innerWidth;
const settleSurface = (driver: SurfaceDriver) => {
    driver.stop();
    driver.restore();
    // The destination now occupies the same shell at its resting position.
    driver.rest(0);
};
/** Whether Back has a previous screen to uncover, so a tap can pop like the swipe. */
export const hasBackUnderlay = (surface?: HTMLElement | null) => underlayElement(surface) !== null;
const entrances = new Set<() => void>();
/** The longest content waits for a push: a spring caught by a finger never settles. */
const ENTRANCE_HOLD_MS = 900;
let entrance: Promise<void> | null = null;
/**
 * A pushed screen starts beyond the trailing edge, so what holds it reaches there too: a
 * `scrollIntoView` on the new page (its tabs) scrolls the document or the body sideways to it, and
 * the page shows at once, in the wrong place. A scroll event precedes the paint, so with this the
 * shift never shows. Clipping the holder instead would hide the native controls.
 */
const pinHolder = ({target}: Event) => {
    const holder = target === document ? document.scrollingElement : (target as Element);
    if (holder?.scrollLeft && holder.querySelector('.dg-app-shell--mobile')) holder.scrollLeft = 0;
};
/** Marks a push under way; the returned call ends it (at the latest after the hold). */
const beginEntrance = () => {
    let resolve: () => void = () => undefined;
    const settled = new Promise<void>((done) => {
        resolve = done;
    });
    entrance = settled;
    const release = () => {
        // A second push within the hold keeps its own pin.
        if (entrance === settled) {
            entrance = null;
            document.removeEventListener('scroll', pinHolder, true);
        }
        resolve();
    };
    document.addEventListener('scroll', pinHolder, true);
    const timer = setTimeout(release, ENTRANCE_HOLD_MS);
    return () => {
        clearTimeout(timer);
        release();
    };
};
/**
 * Resolves once no screen is sliding in. A pushed screen's content that arrives mid-slide (a
 * thread's messages) waits for it: rendering it then would stall the spring for frames, and the
 * screen would jump instead of sliding.
 */
export const navigationSettled = (): Promise<void> => entrance ?? Promise.resolve();
/**
 * A screen just pushed over the predecessor it renders under itself slides in over it. Called by
 * the underlay as it mounts with the pushed screen, before that screen first paints.
 */
export const enterOverBackUnderlay = () => {
    for (const enter of entrances) enter();
};
// As an iOS pop: the previous screen starts a third of the way out and settles as the page leaves.
const UNDERLAY_PARALLAX = 0.3;
const BACK_PROGRESS = '--dg-back-progress';
// Written every frame on the underlay, above native controls: it only moves them.
declareMotionProperties(BACK_PROGRESS);
const paintSurface = (surface: HTMLElement | null, value: number) => {
    // Layer surfaces keep a stylesheet transition for their sheet pose; never let it smooth frames.
    surface?.style.setProperty('transition', 'none');
    surface?.style.setProperty('transform', `translateX(${value}px)`);
    const underlay = underlayElement(surface);
    if (underlay) {
        const width = widthOf(surface);
        const progress = Math.min(1, Math.max(0, value / width));
        underlay.style.setProperty('width', `${Math.max(0, value)}px`);
        underlay.style.setProperty(BACK_PROGRESS, String(progress));
        underlayStage(underlay)?.style.setProperty(
            'transform',
            `translateX(${-(1 - progress) * UNDERLAY_PARALLAX * width}px)`,
        );
    }
    syncNavigationPresentation();
};
const clearSurface = (surface: HTMLElement | null) => {
    surface?.style.removeProperty('transform');
    surface?.style.removeProperty('transition');
    // The underlay keeps the pose the spring reached until React removes it. Collapsing its
    // mask here hides the destination's native controls before their next owner can adopt them.
    // A cancelled pop or completed push already painted a zero-width mask on its final frame.
    // Let the bridge observers read the completed React commit; synchronizing during cleanup
    // would move the outgoing controls back on screen before their owners are detached.
};

/** How long a committed Back waits for its destination before returning the page. */
const ARRIVAL_TIMEOUT_MS = 600;

/** The destination appears in place; a short fade replaces the slide it never had. */
const revealSurface = (surface: HTMLElement | null) => {
    if (!surface || prefersReducedMotion() || typeof surface.animate !== 'function') return;
    surface.animate([{opacity: 0}, {opacity: 1}], {duration: 160, easing: 'ease-out'});
};

/**
 * A committed Back holds its page off screen until the destination renders in the same shell,
 * then clears it before that frame paints: the previous screen appears where it belongs instead
 * of sliding in from the trailing edge like a forward push. A navigation that never arrives
 * returns the page as a cancelled Back would.
 */
const useDestinationArrival = (
    resetKey: string,
    home: () => void,
    settle: () => void,
    getSurface: () => HTMLElement | null,
) => {
    const arrival = useRef<number | undefined>(undefined);
    // An underlay already shows the destination where it will render: swap without a fade.
    const uncovered = useRef(false);
    const latest = useRef({home, settle, getSurface});
    latest.current = {home, settle, getSurface};
    const cancel = () => {
        window.clearTimeout(arrival.current);
        arrival.current = undefined;
    };
    useLayoutEffect(
        () => () => {
            if (arrival.current === undefined) {
                latest.current.home();
                return;
            }
            cancel();
            latest.current.settle();
            if (!uncovered.current) revealSurface(latest.current.getSurface());
        },
        [resetKey],
    );
    useEffect(() => cancel, []);
    return {
        hold: () => {
            cancel();
            uncovered.current = hasBackUnderlay(getSurface());
            arrival.current = window.setTimeout(() => {
                arrival.current = undefined;
                latest.current.home();
            }, ARRIVAL_TIMEOUT_MS);
        },
        cancel,
    };
};

/** The surface's driver, painting through the latest getter and released on unmount. */
const useBackSurfaceDriver = (getSurface: () => HTMLElement | null, release: () => void) => {
    const latest = useRef({getSurface, release});
    latest.current = {getSurface, release};
    const [driver] = useState(() =>
        createSurfaceDriver({
            surface: () => latest.current.getSurface(),
            paint: (value) => paintSurface(latest.current.getSurface(), value),
            clear: () => clearSurface(latest.current.getSurface()),
        }),
    );
    useEffect(
        () => () => {
            latest.current.release();
            driver.stop();
            driver.release();
            driver.restore();
        },
        [],
    );
    return driver;
};

/**
 * A screen pushed over its predecessor slides in from the trailing edge, as a navigation push:
 * the reverse of a pop, on the same spring, uncovering nothing at its end. It is placed off screen
 * before its first paint and starts moving on the next frame, as UIKit starts a push on the tap:
 * a spring frame the main thread stalls (the screen's native controls, its data) slows the slide
 * instead of skipping it. The underlay that mounts with the pushed screen asks for it.
 */
const useEntrance = (
    driver: SurfaceDriver,
    screen: {readonly current: {getSurface: () => HTMLElement | null}},
    interrupt: () => void,
    enabled: boolean,
) => {
    const latest = useRef(interrupt);
    latest.current = interrupt;
    const pending = useRef<(() => void) | undefined>(undefined);
    const enter = useCallback(() => {
        pending.current?.();
        latest.current();
        const surface = screen.current.getSurface();
        if (!surface) return;
        const width = widthOf(surface);
        // Off screen at once: the driver owns this pose and springs from it.
        driver.stop();
        driver.rest(width, true);
        paintSurface(surface, width);
        const settle = beginEntrance();
        pending.current = settle;
        // A finger that catches the sliding screen (a Back swipe) owns it from then on, and the
        // held content follows at the latest after ENTRANCE_HOLD_MS.
        driver.animate(0, {
            max: width,
            onSettle: () => {
                pending.current = undefined;
                driver.restore();
                settle();
            },
        });
    }, [driver, screen]);
    useLayoutEffect(() => {
        if (!enabled) return undefined;
        entrances.add(enter);
        return () => {
            entrances.delete(enter);
            pending.current?.();
        };
    }, [enabled, enter]);
    return enter;
};

/** A settling Back yields to a new touch, a lost window and a layer that now blocks it. */
const listenForInterruptions = (
    surface: HTMLElement,
    interrupt: () => void,
    canCommit: () => boolean,
) => {
    const unsubscribe = subscribeOverlayDepth(() => {
        if (!canCommit()) interrupt();
    });
    const interruptions = ['touchstart', 'pointerdown', 'visibilitychange'] as const;
    const documents = new Set([document, surface.ownerDocument]);
    const views = new Set([window, surface.ownerDocument.defaultView ?? window]);
    for (const owner of documents)
        for (const name of interruptions) owner.addEventListener(name, interrupt, true);
    for (const view of views) {
        view.addEventListener('blur', interrupt);
        view.addEventListener('pagehide', interrupt);
    }
    return () => {
        for (const owner of documents)
            for (const name of interruptions) owner.removeEventListener(name, interrupt, true);
        for (const view of views) {
            view.removeEventListener('blur', interrupt);
            view.removeEventListener('pagehide', interrupt);
        }
        unsubscribe();
    };
};

/**
 * Translate the current surface without replacing its native control owners.
 * Release, commit and return run on requestAnimationFrame, the finger's clock, so native
 * glass anchored inside the surface moves with the page instead of trailing a CSS transition.
 */
export const useInteractiveMobileBack = (
    onBack: () => void,
    resetKey: string,
    getSurface: () => HTMLElement | null,
    canCommit: () => boolean = () => true,
    {enabled = true, destinationKey}: {enabled?: boolean; destinationKey?: string} = {},
) => {
    const latest = useRef({onBack, getSurface, canCommit});
    latest.current = {onBack, getSurface, canCommit};
    const cleanup = useRef<(() => void) | undefined>(undefined);
    const release = () => {
        cleanup.current?.();
        cleanup.current = undefined;
    };
    const surface = () => latest.current.getSurface();
    const driver = useBackSurfaceDriver(surface, release);
    /** Return the surface to rest, keeping a return that is already under way. */
    const home = (velocity = 0) => {
        release();
        driver.release();
        driver.animate(0, {velocity, max: widthOf(surface()), onSettle: driver.restore});
    };
    const arrival = useDestinationArrival(
        `${resetKey}:${destinationKey ?? ''}`,
        () => home(),
        () => settleSurface(driver),
        surface,
    );
    const enter = useEntrance(
        driver,
        latest,
        () => {
            release();
            arrival.cancel();
        },
        enabled,
    );
    const progress = (distance: number) => {
        if (!latest.current.getSurface()) return;
        if (!driver.dragging) {
            release();
            arrival.cancel();
        }
        driver.track(distance, 0, widthOf(latest.current.getSurface()));
    };
    const finish = (complete: boolean) => {
        const velocity = driver.release();
        const shell = latest.current.getSurface();
        if (!complete || !shell) {
            home(velocity);
            return;
        }
        const action = latest.current.onBack;
        const width = widthOf(shell);
        if (!hasBackUnderlay(shell) && !driver.value()) {
            if (latest.current.canCommit()) action();
            return;
        }
        const commit = () => {
            release();
            if (!shell.isConnected || !latest.current.canCommit()) {
                home();
                return;
            }
            arrival.hold();
            action();
        };
        release();
        if (driver.value() >= width - 1) commit();
        else {
            cleanup.current = listenForInterruptions(
                shell,
                () => home(),
                () => latest.current.canCommit(),
            );
            driver.animate(width, {velocity, max: width, onSettle: commit});
        }
    };
    return {enter, progress, finish};
};
