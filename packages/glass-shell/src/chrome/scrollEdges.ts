import {type RefObject, useEffect} from 'react';

/** Which ends of a scroller hide content: the top when scrolled down, the bottom when more is below. */
export function scrollEdges(
    element: Pick<HTMLElement, 'scrollTop' | 'scrollHeight' | 'clientHeight'>,
) {
    const top = element.scrollTop > 1;
    const bottom = element.scrollTop + element.clientHeight < element.scrollHeight - 1;
    return {top, bottom};
}

/**
 * Marks a scroller with `data-hidden-top` / `data-hidden-bottom` while content is hidden past
 * that end: a list fades only on the side with hidden content, never at rest.
 */
export function useScrollEdges(ref: RefObject<HTMLElement | null>) {
    useEffect(() => {
        const element = ref.current;
        if (!element) return undefined;
        const update = () => {
            const {top, bottom} = scrollEdges(element);
            if (top) element.dataset.hiddenTop = '';
            else delete element.dataset.hiddenTop;
            if (bottom) element.dataset.hiddenBottom = '';
            else delete element.dataset.hiddenBottom;
        };
        update();
        element.addEventListener('scroll', update, {passive: true});
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
        observer?.observe(element);
        for (const child of Array.from(element.children)) observer?.observe(child);
        return () => {
            element.removeEventListener('scroll', update);
            observer?.disconnect();
        };
    }, [ref]);
}

/** The open section rests between the bars that float over both ends of the list. */
export function revealActiveNavItem(nav: HTMLElement | null) {
    const viewport = nav?.closest<HTMLElement>('.dg-scroll-area__viewport') ?? nav;
    const active = nav?.querySelector('[aria-current="page"]');
    if (!viewport || !active) return;
    const bounds = viewport.getBoundingClientRect();
    const style = getComputedStyle(viewport);
    const top = bounds.top + (Number.parseFloat(style.paddingTop) || 0);
    const bottom = bounds.bottom - (Number.parseFloat(style.paddingBottom) || 0);
    const item = active.getBoundingClientRect();
    if (item.bottom > bottom) viewport.scrollTop += item.bottom - bottom;
    else if (item.top < top) viewport.scrollTop -= top - item.top;
}
