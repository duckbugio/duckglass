import {useLayoutEffect} from 'react';

/** Close to UIKit's keyboard curve, a critically damped spring that arrives with its duration. */
const keyboardProgress = (part: number) =>
    part >= 1 ? 1 : 1 - (1 + 9 * part) * Math.exp(-9 * part);

/** How long a height announced by the native keyboard outranks a viewport that lags behind it. */
const ANNOUNCED_MS = 1_000;

/**
 * The room above a keyboard. WebKit resizes its viewport only once the keyboard has stopped; a
 * native field announces the keyboard as it starts (`native-glass:keyboard`), and the height then
 * goes with it frame by frame.
 */
function trackVisibleHeight(view: Window, apply: (height: number) => void) {
    const viewport = view.visualViewport;
    const reported = () => viewport?.height ?? view.innerHeight;
    let current = reported();
    let announced: number | null = null;
    let motion = 0;
    let release: ReturnType<typeof setTimeout> | undefined;
    const set = (height: number) => {
        current = height;
        apply(height);
    };
    const update = () => {
        if (viewport && viewport.scale !== 1) return;
        const height = reported();
        if (announced !== null && Math.abs(height - announced) < 1.5 && !motion) announced = null;
        set(announced === null ? height : current);
    };
    const onKeyboard = (event: Event) => {
        const {overlap, duration} = (event as CustomEvent<{overlap: number; duration: number}>)
            .detail;
        const from = current;
        const height = view.innerHeight - overlap;
        const length = duration * 1_000;
        const began = performance.now();
        announced = height;
        cancelAnimationFrame(motion);
        clearTimeout(release);
        // The page never got there by itself (a hardware keyboard, a rotation): what it reports wins.
        release = setTimeout(() => {
            announced = null;
            update();
        }, length + ANNOUNCED_MS);
        const step = (now: number) => {
            const part = length > 0 ? Math.max(0, now - began) / length : 1;
            motion = part < 1 ? requestAnimationFrame(step) : 0;
            set(from + (height - from) * keyboardProgress(part));
            if (!motion) update();
        };
        motion = requestAnimationFrame(step);
    };
    view.addEventListener('native-glass:keyboard', onKeyboard);
    return {
        update,
        stop: () => {
            cancelAnimationFrame(motion);
            clearTimeout(release);
            view.removeEventListener('native-glass:keyboard', onKeyboard);
        },
    };
}

/** Keep the app frame above the keyboard; only its inner regions may scroll. */
export function useCompactViewport(enabled: boolean, ownerDocument: Document = document) {
    useLayoutEffect(() => {
        if (!enabled) return undefined;
        const root = ownerDocument.documentElement;
        const view = ownerDocument.defaultView ?? window;
        const viewport = view.visualViewport;
        let frame = 0;
        const {update, stop} = trackVisibleHeight(view, (visible) => {
            const height = `${visible}px`;
            if (root.style.getPropertyValue('--dg-visible-height') !== height)
                root.style.setProperty('--dg-visible-height', height);
            if (view.scrollX || view.scrollY) view.scrollTo(0, 0);
        });
        const schedule = () => {
            if (!frame)
                frame = requestAnimationFrame(() => {
                    frame = 0;
                    update();
                });
        };
        root.classList.add('dg-mobile-viewport');
        update();
        // Theme mirroring can copy the opener's height; this document owns keyboard geometry.
        const theme = new MutationObserver(update);
        theme.observe(root, {attributes: true, attributeFilter: ['style']});
        viewport?.addEventListener('resize', schedule);
        viewport?.addEventListener('scroll', schedule);
        view.addEventListener('resize', schedule);
        return () => {
            cancelAnimationFrame(frame);
            stop();
            theme.disconnect();
            viewport?.removeEventListener('resize', schedule);
            viewport?.removeEventListener('scroll', schedule);
            view.removeEventListener('resize', schedule);
            root.classList.remove('dg-mobile-viewport');
            root.style.removeProperty('--dg-visible-height');
        };
    }, [enabled, ownerDocument]);
}
