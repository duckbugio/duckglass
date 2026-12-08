const focusSelector =
    'button, input, select, textarea, a[href], summary, iframe, [contenteditable="true"], audio[controls], video[controls], [tabindex]';

/** Follow focus through the same-origin document used by an overlay portal. */
export const activeElementOf = (owner: Document = document): Element | null => {
    let top = owner;
    while (top.defaultView?.frameElement) top = top.defaultView.frameElement.ownerDocument;
    let active = top.activeElement;
    while (active?.tagName === 'IFRAME') {
        const nested = (active as HTMLIFrameElement).contentDocument?.activeElement;
        if (!nested) break;
        active = nested;
    }
    return active;
};

export const htmlElementOf = (node: Element | null) =>
    node?.namespaceURI === 'http://www.w3.org/1999/xhtml' ? (node as HTMLElement) : null;

const isVisible = (node: HTMLElement) => {
    if (node.closest('[inert], [hidden], [aria-hidden="true"]') || node.matches(':disabled'))
        return false;
    if (node.checkVisibility?.({visibilityProperty: true}) === false) return false;
    for (let ancestor: HTMLElement | null = node; ancestor; ancestor = ancestor.parentElement) {
        const style = (ancestor.ownerDocument.defaultView ?? window).getComputedStyle(ancestor);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        if (
            ancestor.tagName === 'DETAILS' &&
            !ancestor.hasAttribute('open') &&
            !ancestor.querySelector('summary')?.contains(node)
        )
            return false;
    }
    return true;
};
const focusable = (roots: HTMLElement[]) =>
    roots
        .flatMap((root) => Array.from(root.querySelectorAll<HTMLElement>(focusSelector)))
        .filter((node) => node.tabIndex >= 0 && isVisible(node));
export const focusFirst = (root: HTMLElement | null | undefined) => {
    if (!root) return;
    const initial = root.matches('[data-overlay-initial-focus]')
        ? root
        : root.querySelector<HTMLElement>('[data-overlay-initial-focus]');
    if (initial && isVisible(initial)) {
        initial.focus({preventScroll: true});
        return;
    }
    const targets = focusable([root]);
    (
        targets.find((node) => node.matches('[autofocus], input, textarea, select')) ??
        targets[0] ??
        root
    ).focus({preventScroll: true});
};
export const trapTab = (
    event: KeyboardEvent,
    roots: HTMLElement[],
    root: HTMLElement | null | undefined,
) => {
    const targets = focusable(roots);
    const index = targets.indexOf(activeElementOf(root?.ownerDocument) as HTMLElement);
    if (!targets.length) {
        event.preventDefault();
        root?.focus();
        return;
    }
    if (
        index < 0 ||
        (event.shiftKey && index === 0) ||
        (!event.shiftKey && index === targets.length - 1)
    ) {
        event.preventDefault();
        targets[event.shiftKey ? targets.length - 1 : 0].focus();
    }
};
