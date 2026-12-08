import {useLayoutEffect} from 'react';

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
        if (!container || !dialog) return undefined;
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
