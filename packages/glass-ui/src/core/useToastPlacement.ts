import {type RefObject, useLayoutEffect} from 'react';

function dockBounds(element: HTMLElement, rect: DOMRect, viewportWidth: number) {
    const width = Number.parseFloat(element.style.getPropertyValue('--dg-native-tab-width'));
    const left = Number.parseFloat(element.style.getPropertyValue('--dg-native-tab-left'));
    return width > 0 && left >= 0 && left + width <= viewportWidth ? {left, width} : rect;
}

function measureObstacles(obstacles: Set<HTMLElement>, height: number, width: number) {
    let bottom = 0;
    let dock: {left: number; width: number} | undefined;
    let searchRight = 0;
    for (const element of obstacles) {
        const rect = element.getBoundingClientRect();
        // Native controls deliberately hide their measurable web anchors.
        if (!rect.width || !rect.height || rect.top >= height) continue;
        bottom = Math.max(bottom, height - rect.top);
        if (element.closest('[data-back-underlay]') || rect.left < 0 || rect.right > width)
            continue;
        if (element.dataset.toastObstacle === 'dock') dock = dockBounds(element, rect, width);
        if (element.dataset.toastObstacle === 'search')
            searchRight = Math.max(searchRight, rect.right);
    }
    if (!dock) return {bottom, bounds: undefined};
    const right = Math.max(dock.left + dock.width, searchRight);
    return {bottom, bounds: {left: dock.left, right: width - right, width: right - dock.left}};
}

/** Keep portaled notifications clear of the keyboard and aligned to the visible dock. */
export const useToastPlacement = (
    ref: RefObject<HTMLElement | null>,
    owner: Document,
    visible: boolean,
) => {
    useLayoutEffect(() => {
        const target = ref.current;
        const view = owner.defaultView;
        if (!visible || !target || !view) return undefined;
        let frame = 0;
        const observed = new Set<HTMLElement>();
        const place = (property: string, value?: number) => {
            const next = value === undefined ? '' : `${value}px`;
            if (target.style.getPropertyValue(property) === next) return;
            if (next) target.style.setProperty(property, next);
            else target.style.removeProperty(property);
        };
        const update = () => {
            frame = 0;
            const viewport = view.visualViewport;
            const height = (viewport?.height ?? view.innerHeight) + (viewport?.offsetTop ?? 0);
            const width = owner.documentElement.clientWidth || view.innerWidth;
            const {bottom, bounds} = measureObstacles(observed, height, width);
            place('--dg-toast-visible-bottom', height);
            place('--dg-toast-bottom-obstruction', bottom);
            place('--dg-toast-dock-left', bounds?.left);
            place('--dg-toast-dock-width', bounds?.width);
            place('--dg-toast-dock-right', bounds?.right);
        };
        const schedule = () => {
            if (!frame) frame = view.requestAnimationFrame(update);
        };
        const resize = new view.ResizeObserver(schedule);
        const watch = () => {
            const obstacles = new Set(owner.querySelectorAll<HTMLElement>('[data-toast-obstacle]'));
            for (const element of observed) {
                if (!obstacles.has(element)) resize.unobserve(element);
            }
            for (const element of obstacles) {
                if (!observed.has(element)) resize.observe(element);
            }
            observed.clear();
            obstacles.forEach((element) => observed.add(element));
        };
        const mutation = new view.MutationObserver(() => {
            watch();
            schedule();
        });
        mutation.observe(owner.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'style', 'hidden', 'data-toast-obstacle'],
        });
        view.addEventListener('resize', schedule);
        view.visualViewport?.addEventListener('resize', schedule);
        view.visualViewport?.addEventListener('scroll', schedule);
        watch();
        update();
        return () => {
            view.cancelAnimationFrame(frame);
            resize.disconnect();
            mutation.disconnect();
            view.removeEventListener('resize', schedule);
            view.visualViewport?.removeEventListener('resize', schedule);
            view.visualViewport?.removeEventListener('scroll', schedule);
            place('--dg-toast-visible-bottom');
            place('--dg-toast-bottom-obstruction');
            place('--dg-toast-dock-left');
            place('--dg-toast-dock-width');
            place('--dg-toast-dock-right');
        };
    }, [ref, owner, visible]);
};
