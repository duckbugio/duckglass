import {isMobileNavigationBlocked} from '../gestures/useIosBackSwipe';

export function scrollMobilePageToTop() {
    const page = document.querySelector<HTMLElement>(
        '.dg-app-shell--mobile > .dg-app-shell__content',
    );
    if (!page || isMobileNavigationBlocked()) return;

    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    for (const element of [page, ...page.querySelectorAll<HTMLElement>('*')]) {
        if (!element.scrollTop || element.closest('[inert], [aria-hidden="true"], textarea')) {
            continue;
        }
        if (['auto', 'scroll'].includes(getComputedStyle(element).overflowY)) {
            element.scrollTo({top: 0, behavior});
        }
    }
}
