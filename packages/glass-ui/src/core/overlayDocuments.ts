import {htmlElementOf} from './overlayFocus';

export const overlayDocuments = (roots: readonly (HTMLElement | null | undefined)[]) => {
    const documents = new Set([document]);
    for (const root of roots) {
        let owner = root?.ownerDocument;
        while (owner) {
            documents.add(owner);
            owner = owner.defaultView?.frameElement?.ownerDocument;
        }
    }
    return documents;
};

const background = new Map<HTMLElement, boolean>();
const previousOverflow = new Map<Document, string>();

const protectFrames = (surfaces: HTMLElement[]) => {
    const roots: Element[] = [...surfaces];
    for (const surface of surfaces) {
        let frame = surface.ownerDocument.defaultView?.frameElement;
        while (frame) {
            roots.push(frame);
            frame = frame.ownerDocument.defaultView?.frameElement;
        }
    }
    return roots;
};

const inertDocument = (owner: Document, protectedRoots: Element[]) => {
    for (const child of Array.from(owner.body.children)) {
        const node = htmlElementOf(child);
        if (!node || ['SCRIPT', 'STYLE'].includes(node.tagName)) continue;
        if (protectedRoots.some((root) => node.contains(root))) continue;
        background.set(node, node.inert);
        node.inert = true;
    }
};

/** One overlay stack owns background input and scroll across its portal documents. */
export const syncOverlayDocuments = (
    documents: Set<Document>,
    modalSurfaces: HTMLElement[] | undefined,
    lockScroll: boolean,
) => {
    background.forEach((inert, node) => Object.assign(node, {inert}));
    background.clear();
    if (modalSurfaces) {
        // An iframe carrying the active portal must stay interactive in its parent document.
        const protectedRoots = protectFrames(modalSurfaces);
        for (const owner of documents) inertDocument(owner, protectedRoots);
    }
    const locked = lockScroll ? documents : new Set<Document>();
    for (const [owner, overflow] of previousOverflow) {
        if (locked.has(owner)) continue;
        owner.body.style.overflow = overflow;
        previousOverflow.delete(owner);
    }
    for (const owner of locked) {
        if (!previousOverflow.has(owner)) previousOverflow.set(owner, owner.body.style.overflow);
        owner.body.style.overflow = 'hidden';
    }
};

export const observeOverlayDocument = (
    root: HTMLElement | null | undefined,
    update: () => void,
) => {
    if (!root) return () => undefined;
    const owner = root.ownerDocument;
    const view = owner.defaultView ?? window;
    const resize = new ResizeObserver(update);
    const mutation = new MutationObserver(update);
    resize.observe(root);
    mutation.observe(root, {attributes: true, attributeFilter: ['style', 'class']});
    owner.addEventListener('scroll', update, true);
    view.addEventListener('resize', update);
    view.visualViewport?.addEventListener('resize', update);
    view.visualViewport?.addEventListener('scroll', update);
    return () => {
        resize.disconnect();
        mutation.disconnect();
        owner.removeEventListener('scroll', update, true);
        view.removeEventListener('resize', update);
        view.visualViewport?.removeEventListener('resize', update);
        view.visualViewport?.removeEventListener('scroll', update);
    };
};
