import {type ComponentType, type RefObject, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';

/** Room the chrome takes inside the content area: header, dock, safe areas. */
export type OverlayInsets = {top: number; right: number; bottom: number; left: number};

/** What `GlassManifest.overlay` receives. */
export type OverlayProps = {
    /** The content area in viewport coordinates (the overlay layer covers the viewport). */
    content: DOMRect;
    /** The part of `content` the chrome covers: a floating control keeps out of it. */
    insets: OverlayInsets;
};

const sameRect = (a: DOMRect, b: DOMRect) =>
    a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

const sameInsets = (a: OverlayInsets, b: OverlayInsets) =>
    a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left;

/**
 * The element's box without the translations on it and its ancestors up to the body, where
 * the overlay sits. A tab swipe slides the content, and a Back swipe or the drawer the whole
 * shell, with a transform no resize observer reports: a rect read mid-slide would stay
 * shifted until the next resize. The shell only translates; a scale would need more than this.
 */
function layoutRect(element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    let x = 0;
    let y = 0;
    const view = element.ownerDocument.defaultView;
    if (!view?.DOMMatrixReadOnly) return rect;
    const body = element.ownerDocument.body;
    for (let node: Element | null = element; node && node !== body; node = node.parentElement) {
        const transform = view.getComputedStyle(node).transform;
        if (!transform || transform === 'none') continue;
        const matrix = new view.DOMMatrixReadOnly(transform);
        x += matrix.e;
        y += matrix.f;
    }
    // A spring's fractional offsets would leave float noise and a needless re-render.
    const round = (value: number) => Math.round(value * 100) / 100;
    return new DOMRect(round(rect.x - x), round(rect.y - y), rect.width, rect.height);
}

/**
 * The layer of floating app UI (a call pill, a mini player): above the page and the dock, below
 * the drawer, sheets and dialogs. It covers the viewport and lets presses through; the app's
 * component places itself from the content rect and the chrome's insets, so it needs neither
 * shell selectors nor `position: fixed`. Re-measured on resize and whenever the chrome changes
 * its metrics.
 */
export function OverlayHost({
    overlay: Overlay,
    content,
}: {
    overlay: ComponentType<OverlayProps>;
    content: RefObject<HTMLElement | null>;
}) {
    const probe = useRef<HTMLDivElement>(null);
    const [state, setState] = useState<{content: DOMRect; insets: OverlayInsets} | null>(null);
    useLayoutEffect(() => {
        const area = content.current;
        const clear = probe.current;
        if (!area || !clear) return undefined;
        let frame = 0;
        const measure = () => {
            frame = 0;
            const rect = layoutRect(area);
            const free = layoutRect(clear);
            const insets = {
                top: Math.max(0, free.top - rect.top),
                right: Math.max(0, rect.right - free.right),
                bottom: Math.max(0, rect.bottom - free.bottom),
                left: Math.max(0, free.left - rect.left),
            };
            setState((previous) =>
                previous && sameRect(previous.content, rect) && sameInsets(previous.insets, insets)
                    ? previous
                    : {content: rect, insets},
            );
        };
        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(measure);
        };
        measure();
        const observer =
            typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
        observer?.observe(area);
        observer?.observe(clear);
        window.addEventListener('resize', schedule);
        return () => {
            observer?.disconnect();
            window.removeEventListener('resize', schedule);
            if (frame) cancelAnimationFrame(frame);
        };
    }, [content]);
    return (
        <>
            {/* The chrome's clear area, in the shell's own metrics. */}
            <div ref={probe} className="dg-shell-overlay-probe" aria-hidden />
            {/* On the body: it stays put while a Back swipe or the drawer moves the shell. */}
            {createPortal(
                <div className="dg-shell-overlay">
                    {state ? <Overlay content={state.content} insets={state.insets} /> : null}
                </div>,
                document.body,
            )}
        </>
    );
}
