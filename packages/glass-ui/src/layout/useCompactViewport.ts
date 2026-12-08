import {useLayoutEffect} from 'react';

/** Keep the app frame above the keyboard; only its inner regions may scroll. */
export function useCompactViewport(enabled: boolean, ownerDocument: Document = document) {
    useLayoutEffect(() => {
        if (!enabled) return undefined;
        const root = ownerDocument.documentElement;
        const view = ownerDocument.defaultView ?? window;
        const viewport = view.visualViewport;
        let frame = 0;
        const update = () => {
            if (viewport && viewport.scale !== 1) return;
            const height = `${viewport?.height ?? view.innerHeight}px`;
            if (root.style.getPropertyValue('--dg-visible-height') !== height)
                root.style.setProperty('--dg-visible-height', height);
            if (view.scrollX || view.scrollY) view.scrollTo(0, 0);
        };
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
            theme.disconnect();
            viewport?.removeEventListener('resize', schedule);
            viewport?.removeEventListener('scroll', schedule);
            view.removeEventListener('resize', schedule);
            root.classList.remove('dg-mobile-viewport');
            root.style.removeProperty('--dg-visible-height');
        };
    }, [enabled, ownerDocument]);
}
