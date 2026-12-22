import {useLayoutEffect, useRef} from 'react';
import {type ScrollMark, scrollBehind} from './screenStack';

export function screenViewport(main: HTMLElement) {
    return main.querySelector<HTMLElement>('.dg-scroll-area__viewport');
}

/** Puts a screen back where it was, again for a moment while its data arrives and it grows. */
export function restoreScroll(main: HTMLElement, mark: ScrollMark) {
    let frames = 0;
    let frame = 0;
    const apply = () => {
        main.scrollTo({top: mark.main});
        const viewport = screenViewport(main);
        viewport?.scrollTo({top: mark.viewport});
        const settled =
            Math.abs(main.scrollTop - mark.main) < 1 &&
            (!viewport || Math.abs(viewport.scrollTop - mark.viewport) < 1);
        frames += 1;
        if (!settled && frames < 60) frame = requestAnimationFrame(apply);
    };
    apply();
    return () => cancelAnimationFrame(frame);
}

/** Draws the screen under a Back swipe where it was left, as the real one returns. */
export function useScrollBehind(href: string | undefined) {
    const content = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const mark = href ? scrollBehind(href) : undefined;
        return content.current && mark ? restoreScroll(content.current, mark) : undefined;
    }, [href]);
    return content;
}
