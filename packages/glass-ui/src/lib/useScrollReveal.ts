import {useCallback, useRef} from 'react';

export type ScrollRevealOptions = {replay?: boolean};

/**
 * Once the entrance has played, leave the surface in the static `instant` state. While
 * `visible` still matches the entrance rules, every node React moves (realtime reorders)
 * restarts its animation from the hidden frame.
 */
const settle = (node: HTMLElement, current: () => boolean) => {
    // Loops and scroll-driven effects never finish; only time-based entrances are awaited.
    const entrance =
        typeof node.getAnimations === 'function'
            ? node
                  .getAnimations({subtree: true})
                  .filter(
                      (animation) =>
                          animation.timeline === node.ownerDocument.timeline &&
                          Number.isFinite(Number(animation.effect?.getComputedTiming().endTime)),
                  )
            : [];
    return Promise.allSettled(entrance.map((animation) => animation.finished)).then(() => {
        if (current() && node.getAttribute('data-scroll-reveal') === 'visible')
            node.setAttribute('data-scroll-reveal', 'instant');
    });
};

/** Reveal on entry; optional replay rearms only after the surface leaves the viewport. */
export function useScrollReveal<T extends HTMLElement = HTMLElement>(
    ready = true,
    {replay = false}: ScrollRevealOptions = {},
) {
    const revealed = useRef(false);
    return useCallback(
        (node: T | null) => {
            if (
                !node ||
                !ready ||
                (!replay && revealed.current) ||
                typeof IntersectionObserver === 'undefined'
            )
                return undefined;
            const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
            if (preference.matches) {
                revealed.current = true;
                return undefined;
            }
            let entrance = 0;
            const finish = (instant = false) => {
                revealed.current = true;
                entrance += 1;
                node.setAttribute('data-scroll-reveal', instant ? 'instant' : 'visible');
                // A replayed entrance must not be cut short by the previous one settling.
                const played = entrance;
                if (!instant) settle(node, () => played === entrance).catch(() => undefined);
            };
            const observer = new IntersectionObserver(
                (entries, observation) => {
                    if (!replay && revealed.current) return;
                    if (replay) {
                        if (node.contains(document.activeElement)) return;
                        if (
                            entries.some(
                                (entry) => entry.isIntersecting && entry.intersectionRatio >= 0.25,
                            )
                        ) {
                            if (node.getAttribute('data-scroll-reveal') === 'pending') finish();
                        } else if (entries.every((entry) => !entry.isIntersecting)) {
                            node.setAttribute('data-scroll-reveal', 'pending');
                        }
                    } else if (entries.some((entry) => entry.isIntersecting)) {
                        finish();
                        observation.disconnect();
                    } else node.setAttribute('data-scroll-reveal', 'pending');
                },
                {rootMargin: '0px 0px -40px 0px', threshold: replay ? [0, 0.25] : 0.08},
            );
            const onFocus = () => {
                finish(true);
                if (!replay) observer.disconnect();
            };
            const onPreference = () => {
                if (preference.matches) {
                    finish(true);
                    observer.disconnect();
                }
            };
            if (replay) node.setAttribute('data-scroll-reveal', 'pending');
            observer.observe(node);
            node.addEventListener('focusin', onFocus);
            preference.addEventListener('change', onPreference);
            return () => {
                observer.disconnect();
                node.removeEventListener('focusin', onFocus);
                preference.removeEventListener('change', onPreference);
                node.removeAttribute('data-scroll-reveal');
            };
        },
        [ready, replay],
    );
}
