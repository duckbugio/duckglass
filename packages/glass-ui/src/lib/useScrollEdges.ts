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
 * that end (build 1363): a list fades only on the side with hidden content, never at rest.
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
