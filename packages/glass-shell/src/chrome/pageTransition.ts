/** The new page gets this long to have its rows; then it shows whatever it has. */
const READY_LIMIT_MS = 200;
const POLL_MS = 16;
const LOADING =
    '.dg-app-shell__content :is(.dg-route-loading, .dg-skeleton, [aria-busy="true"]:not(button))';

const wait = (ms: number) =>
    new Promise<void>((resolve) => {
        setTimeout(resolve, ms);
    });

/** A second tap skips the transition under way; only the last one ends the page's state. */
let current: ViewTransition | null = null;

/** Rendering is held during a view transition's update, so this polls instead of frames. */
async function pageReady() {
    const deadline = performance.now() + READY_LIMIT_MS;
    do await wait(POLL_MS);
    while (document.querySelector(LOADING) && performance.now() < deadline);
}

/**
 * Changes the page behind a picture of the old one: the picture stays until the new page has its
 * rows, then the page swells a little and settles, as the glass of the system tab bar does under a
 * finger. The native controls stand above the web view and take no part.
 */
export function pageTransition(navigate: () => unknown) {
    const root = document.documentElement;
    if (
        !root.classList.contains('dg-native-shell_ios') ||
        !('startViewTransition' in document) ||
        matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        navigate();
        return;
    }
    root.dataset.pageTransition = '';
    const transition = document.startViewTransition(async () => {
        await navigate();
        await pageReady();
    });
    current = transition;
    transition.finished
        .catch(() => undefined)
        .finally(() => {
            if (current !== transition) return;
            current = null;
            delete root.dataset.pageTransition;
        });
}
