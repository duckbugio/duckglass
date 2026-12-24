import {type RefObject, useLayoutEffect} from 'react';

const UNDER_HEADER = '[data-sheet-under-header]';
const OWN_SCROLL_BODY = '.dg-detail-sheet__body[data-scroll="false"]';

const px = (value: string) => parseFloat(value) || 0;

/**
 * Lets a native sheet's content scroll under its whole header, as a page scrolls under its
 * bar: the sheet's header and tabs stay on top and the content fades out across their height.
 * Sets `--dg-sheet-overlap` (the header above the container) and `--dg-sheet-top-extent` (header
 * and tabs) on the container; the styles apply only inside a native sheet.
 */
export function useSheetUnderHeader(container: HTMLElement | null) {
    useLayoutEffect(() => {
        const dialog = container?.closest<HTMLElement>('.dg-modal--native-sheet .dg-dialog');
        // A scroll area below already put the whole body under the header.
        if (!container || !dialog || container.parentElement?.closest(UNDER_HEADER))
            return undefined;
        // The container is pulled up by what it overlaps, so its natural place adds that back.
        let applied = 0;
        const measure = () => {
            const natural = container.getBoundingClientRect().top + applied;
            const overlap = Math.max(0, Math.round(natural - dialog.getBoundingClientRect().top));
            const tabs = container.querySelector<HTMLElement>(':scope > .dg-sheet-tabs');
            const style = tabs ? getComputedStyle(tabs) : null;
            const tabsExtent =
                tabs && style
                    ? tabs.offsetHeight + px(style.marginTop) + px(style.marginBottom)
                    : 0;
            applied = overlap;
            container.style.setProperty('--dg-sheet-overlap', `${overlap}px`);
            container.style.setProperty('--dg-sheet-top-extent', `${overlap + tabsExtent}px`);
            container.setAttribute('data-sheet-under-header', '');
        };
        const observer = new ResizeObserver(measure);
        observer.observe(dialog);
        const tabs = container.querySelector(':scope > .dg-sheet-tabs');
        if (tabs) observer.observe(tabs);
        measure();
        return () => {
            observer.disconnect();
            container.removeAttribute('data-sheet-under-header');
            container.style.removeProperty('--dg-sheet-overlap');
            container.style.removeProperty('--dg-sheet-top-extent');
        };
    }, [container]);
}

/** Bodies put under the header by a scroll area, and which one did it. */
const owners = new WeakMap<HTMLElement, HTMLElement>();

/**
 * A scroll area that is the first thing in a sheet's body runs under the native header by
 * itself, so every sheet has the same edge whether the layer scrolls or its content does. A
 * scroll area below something else (tabs, a banner) keeps its own short fade.
 */
export function useScrollAreaUnderHeader(areaRef: RefObject<HTMLElement | null>) {
    useLayoutEffect(() => {
        const area = areaRef.current;
        const dialog = area?.closest<HTMLElement>('.dg-modal--native-sheet .dg-dialog');
        const body = area?.closest<HTMLElement>(OWN_SCROLL_BODY);
        if (!area || !dialog || !body) return undefined;
        const release = () => {
            if (owners.get(body) !== area) return;
            owners.delete(body);
            body.removeAttribute('data-sheet-under-header');
            body.style.removeProperty('--dg-sheet-overlap');
            body.style.removeProperty('--dg-sheet-top-extent');
        };
        const measure = () => {
            const bodyTop = body.getBoundingClientRect().top;
            const first = Math.abs(area.getBoundingClientRect().top - bodyTop) <= 1;
            // A hidden step keeps its scroll area; the one on screen owns the edge.
            if (!first || area.offsetHeight === 0) {
                release();
                return;
            }
            // Another area may have pulled the body up already: its offset is on the body.
            const applied = px(body.style.getPropertyValue('--dg-sheet-overlap'));
            const natural = bodyTop + applied;
            const overlap = Math.max(0, Math.round(natural - dialog.getBoundingClientRect().top));
            owners.set(body, area);
            body.style.setProperty('--dg-sheet-overlap', `${overlap}px`);
            body.style.setProperty('--dg-sheet-top-extent', `${overlap}px`);
            body.setAttribute('data-sheet-under-header', '');
        };
        const observer = new ResizeObserver(measure);
        observer.observe(dialog);
        observer.observe(area);
        measure();
        return () => {
            observer.disconnect();
            release();
        };
    }, [areaRef]);
}
