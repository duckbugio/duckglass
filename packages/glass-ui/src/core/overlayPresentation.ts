import type {RefObject} from 'react';

export const SHEET_PROGRESS_PROPERTY = '--dg-sheet-progress';

// A bottom sheet can crop a control without swapping renderers if it spans its full width.
export const sheetClipTop = (root: HTMLElement, rect: DOMRect, bounds: DOMRect) =>
    root.hasAttribute('data-native-glass-sheet') &&
    rect.left <= bounds.left + 1 &&
    rect.right >= bounds.right - 1
        ? Math.max(0, rect.top)
        : undefined;

type LayerSurface = {ref?: RefObject<HTMLElement | null>; nativeBackground: string};

export const samePresentationDocument = (layer: LayerSurface, anchor: HTMLElement) => {
    const root = layer.ref?.current;
    return !root || root.ownerDocument === anchor.ownerDocument;
};

export const ownsNativePresentation = (root: HTMLElement | null | undefined, anchor: HTMLElement) =>
    Boolean(root?.contains(anchor));

export const readSheetPresentation = (anchor: HTMLElement, layers: readonly LayerSurface[]) => {
    const owner = layers.findLastIndex((layer) =>
        ownsNativePresentation(layer.ref?.current, anchor),
    );
    const viewport = anchor.ownerDocument.defaultView ?? window;
    const viewportHeight = viewport.innerHeight;
    let dimProgress: number | undefined;
    let clipBottom = viewportHeight;
    let bounds: DOMRect | undefined;
    for (let index = owner + 1; index < layers.length; index++) {
        const root = layers[index].ref?.current;
        // A live presentation is already above these controls in the native view hierarchy.
        if (root && root.ownerDocument !== anchor.ownerDocument) continue;
        if (!root?.hasAttribute('data-native-glass-sheet')) continue;
        const progress = root.parentElement?.style.getPropertyValue(SHEET_PROGRESS_PROPERTY);
        if (layers[index].nativeBackground === 'dimmed')
            dimProgress = Math.max(dimProgress ?? 0, progress ? Number(progress) : 1);
        bounds ??= anchor.getBoundingClientRect();
        const top = sheetClipTop(root, root.getBoundingClientRect(), bounds);
        if (top !== undefined) clipBottom = Math.min(clipBottom, top);
    }
    const clip =
        clipBottom < viewportHeight
            ? {x: 0, y: 0, width: viewport.innerWidth, height: clipBottom}
            : undefined;
    return {clip, dimProgress};
};

export const overlapsControl = (root: HTMLElement, bounds: DOMRect, appearance: boolean) => {
    const rect = root.getBoundingClientRect();
    if (appearance && sheetClipTop(root, rect, bounds) !== undefined) return false;
    return (
        rect.left < bounds.right &&
        rect.right > bounds.left &&
        rect.top < bounds.bottom &&
        rect.bottom > bounds.top
    );
};
