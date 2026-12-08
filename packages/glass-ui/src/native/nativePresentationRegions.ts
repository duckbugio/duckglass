const PORTALS = '.dg-popup, .dg-tooltip, .dg-floating-tooltip__content, .dg-toast';
const portalElements = (surface: HTMLElement) =>
    [...surface.ownerDocument.querySelectorAll<HTMLElement>(PORTALS)].filter(
        (element) => !surface.contains(element),
    );

/** Extra DOM portals share the presentation's webview, but can extend beyond its main surface. */
export const nativePresentationRegions = (surface: HTMLElement) =>
    portalElements(surface)
        .flatMap((element) => {
            const view = element.ownerDocument.defaultView ?? window;
            const rect = element.getBoundingClientRect();
            const style = view.getComputedStyle(element);
            if (
                rect.width <= 0 ||
                rect.height <= 0 ||
                element.closest('[hidden]') ||
                style.display === 'none' ||
                style.visibility === 'hidden' ||
                style.visibility === 'collapse'
            )
                return [];
            return [
                {
                    frame: {x: rect.x, y: rect.y, width: rect.width, height: rect.height},
                    radius: parseFloat(style.borderTopLeftRadius) || 0,
                },
            ];
        })
        .slice(0, 64);

/** Observe the existing portal DOM; no separate portal lifecycle or frame polling is needed. */
export const observePresentationRegions = (surface: HTMLElement, refresh: () => void) => {
    const view = surface.ownerDocument.defaultView ?? window;
    const resize = new view.ResizeObserver(refresh);
    let observed = new Set<HTMLElement>();
    const update = () => {
        const next = new Set([surface, ...portalElements(surface)]);
        for (const element of observed) if (!next.has(element)) resize.unobserve(element);
        for (const element of next) if (!observed.has(element)) resize.observe(element);
        observed = next;
    };
    const mutation = new view.MutationObserver(() => {
        update();
        refresh();
    });
    mutation.observe(surface.ownerDocument.body, {
        attributes: true,
        childList: true,
        characterData: true,
        subtree: true,
    });
    mutation.observe(surface.ownerDocument.documentElement, {attributes: true});
    surface.ownerDocument.addEventListener('transitionend', refresh, true);
    surface.ownerDocument.addEventListener('animationend', refresh, true);
    update();
    return () => {
        mutation.disconnect();
        resize.disconnect();
        surface.ownerDocument.removeEventListener('transitionend', refresh, true);
        surface.ownerDocument.removeEventListener('animationend', refresh, true);
    };
};
