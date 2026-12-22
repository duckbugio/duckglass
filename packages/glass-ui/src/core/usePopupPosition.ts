import {type CSSProperties, type RefObject, useEffect, useLayoutEffect, useState} from 'react';
import {isInModalAbove, isNotificationTarget} from './useOverlayLayer';
import {usePresentationDocument} from '../native/NativePresentation';

export type PopupAnchor = Pick<HTMLElement, 'getBoundingClientRect'>;
export const popupAnchorElement = (anchor: PopupAnchor | null | undefined) =>
    anchor && 'nodeType' in anchor && anchor.nodeType === 1 ? (anchor as HTMLElement) : null;

type PopupPosition = CSSProperties & {
    visibility: 'hidden' | 'visible';
    '--dg-popup-anchor-width'?: string;
};

const HIDDEN_POPUP_POSITION: PopupPosition = {
    position: 'fixed',
    left: 8,
    top: 8,
    visibility: 'hidden',
};

const popupViewportHeight = (view: Window) => {
    const viewport = view.visualViewport;
    return viewport?.scale === 1 ? viewport.height : view.innerHeight;
};

const calculatePopupPosition = (
    anchorRect: DOMRect,
    popupRect: Pick<DOMRect, 'width' | 'height'>,
    placement: string,
    view: Window,
): PopupPosition => {
    const viewportHeight = popupViewportHeight(view);
    const inset = 8;
    const gap = 8;
    const horizontal = placement.startsWith('right') || placement.startsWith('left');
    if (horizontal) {
        const preferRight = placement.startsWith('right');
        const spaceRight = view.innerWidth - anchorRect.right - inset - gap;
        const spaceLeft = anchorRect.left - inset - gap;
        const right = preferRight
            ? popupRect.width <= spaceRight || spaceRight >= spaceLeft
            : popupRect.width > spaceLeft && spaceRight > spaceLeft;
        const idealLeft = right ? anchorRect.right + gap : anchorRect.left - popupRect.width - gap;
        const alignEnd = placement.endsWith('end');
        const alignedTop = alignEnd ? anchorRect.bottom - popupRect.height : anchorRect.top;
        const idealTop = placement.endsWith('center')
            ? anchorRect.top + (anchorRect.height - popupRect.height) / 2
            : alignedTop;
        const maxLeft = Math.max(inset, view.innerWidth - popupRect.width - inset);
        const maxTop = Math.max(inset, viewportHeight - popupRect.height - inset);

        return {
            position: 'fixed',
            left: Math.min(Math.max(inset, idealLeft), maxLeft),
            top: Math.min(Math.max(inset, idealTop), maxTop),
            maxHeight: viewportHeight - inset * 2,
            overflowY: 'auto',
            visibility: 'visible',
        };
    }
    const alignEnd = placement.includes('end');
    const preferAbove = placement.startsWith('top');
    const spaceAbove = anchorRect.top - inset - gap;
    const spaceBelow = viewportHeight - anchorRect.bottom - inset - gap;
    const above = preferAbove
        ? popupRect.height <= spaceAbove || spaceAbove >= spaceBelow
        : popupRect.height > spaceBelow && spaceAbove > spaceBelow;
    const alignedLeft = alignEnd ? anchorRect.right - popupRect.width : anchorRect.left;
    const idealLeft = placement.endsWith('center')
        ? anchorRect.left + (anchorRect.width - popupRect.width) / 2
        : alignedLeft;
    const maxLeft = Math.max(inset, view.innerWidth - popupRect.width - inset);
    const idealTop = above ? anchorRect.top - popupRect.height - gap : anchorRect.bottom + gap;
    const maxTop = Math.max(inset, viewportHeight - popupRect.height - inset);

    return {
        position: 'fixed',
        left: Math.min(Math.max(inset, idealLeft), maxLeft),
        top: Math.min(Math.max(inset, idealTop), maxTop),
        maxHeight: viewportHeight - inset * 2,
        overflowY: 'auto',
        visibility: 'visible',
    };
};

export const usePopupPosition = (
    open: boolean,
    anchor: PopupAnchor | null | undefined,
    placement: string,
    popupRef: RefObject<HTMLDivElement | null>,
    onAnchorDisconnect?: () => void,
) => {
    const presentationDocument = usePresentationDocument();
    const element = popupAnchorElement(anchor);
    const owner = element?.ownerDocument ?? presentationDocument;
    const [position, setPosition] = useState<PopupPosition>(HIDDEN_POPUP_POSITION);
    useLayoutEffect(() => {
        if (!open || !anchor) {
            setPosition(HIDDEN_POPUP_POSITION);
            return undefined;
        }
        if (!popupRef.current) return undefined;
        const popup = popupRef.current;
        const view = owner.defaultView ?? window;
        let disconnected = false;
        const handleAnchorDisconnect = () => {
            if (disconnected) return;
            disconnected = true;
            // Hide synchronously so a detached anchor can never yield a visible
            // fallback frame at the viewport inset before React closes the popup.
            popup.style.visibility = 'hidden';
            setPosition(HIDDEN_POPUP_POSITION);
            onAnchorDisconnect?.();
        };
        const update = () => {
            if (element && !element.isConnected) {
                handleAnchorDisconnect();
                return;
            }
            setPosition({
                ...calculatePopupPosition(
                    anchor.getBoundingClientRect(),
                    // Position from the layout box, not the animated visual box.
                    // getBoundingClientRect() includes dg-pop-in's scale(0.98),
                    // which shifts end-aligned popups until the next resize.
                    {width: popup.offsetWidth, height: popup.offsetHeight},
                    placement,
                    view,
                ),
                '--dg-popup-anchor-width': `${anchor.getBoundingClientRect().width}px`,
            });
        };
        update();
        if (disconnected) return undefined;
        const observer = new ResizeObserver(update);
        if (element) observer.observe(element);
        observer.observe(popup);
        const documentObserver = new MutationObserver(() => {
            if (element && !element.isConnected) handleAnchorDisconnect();
        });
        // Coordinate anchors have geometry but no DOM lifecycle to observe.
        if (element) {
            documentObserver.observe(owner, {childList: true, subtree: true});
        }
        view.visualViewport?.addEventListener('resize', update);
        view.visualViewport?.addEventListener('scroll', update);
        view.addEventListener('resize', update);
        view.addEventListener('scroll', update, true);
        return () => {
            observer.disconnect();
            documentObserver.disconnect();
            view.visualViewport?.removeEventListener('resize', update);
            view.visualViewport?.removeEventListener('scroll', update);
            view.removeEventListener('resize', update);
            view.removeEventListener('scroll', update, true);
        };
    }, [anchor, element, owner, onAnchorDisconnect, open, placement, popupRef]);
    return position;
};

const pressIsOutside = (
    target: Node,
    popups: Iterable<RefObject<HTMLElement | null>>,
    anchor: Element | null | undefined,
) => {
    if (anchor?.contains(target)) return false;
    for (const popup of popups) if (popup.current?.contains(target)) return false;
    return true;
};

const withinBoundary = (target: Node, boundaryId: string | undefined) => {
    if (!boundaryId) return false;
    const element = target.nodeType === 1 ? (target as Element) : target.parentElement;
    return (
        element?.closest<HTMLElement>('[data-hover-boundary-id]')?.dataset.hoverBoundaryId ===
        boundaryId
    );
};

export const usePopupOutsideClick = (
    open: boolean,
    anchor: PopupAnchor | null | undefined,
    popupRef: RefObject<HTMLDivElement | null>,
    onClose: (restoreFocus?: boolean) => void,
    interactionBoundaryId?: string,
    /** Popups opened from inside this one: a press in them is not outside. */
    nestedPopups?: ReadonlySet<RefObject<HTMLElement | null>>,
) => {
    const presentationDocument = usePresentationDocument();
    const element = popupAnchorElement(anchor);
    const owner = element?.ownerDocument ?? presentationDocument;
    useEffect(() => {
        if (!open) return undefined;
        const handlePointerDown = (event: PointerEvent) => {
            const target = event.target as Node | null;
            if (!target?.nodeType || isNotificationTarget(target)) return;
            if (!pressIsOutside(target, [popupRef, ...(nestedPopups ?? [])], element)) return;
            if (withinBoundary(target, interactionBoundaryId)) return;
            if (isInModalAbove(popupRef.current, target)) return;
            onClose(false);
        };
        owner.addEventListener('pointerdown', handlePointerDown, true);
        return () => owner.removeEventListener('pointerdown', handlePointerDown, true);
    }, [element, owner, interactionBoundaryId, nestedPopups, onClose, open, popupRef]);
};
