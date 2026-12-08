import {useLiquidGlassMaterial} from '../lib/useLiquidGlassMaterial';
import {type PropsWithChildren, type RefObject, useCallback, useEffect, useRef} from 'react';
import {createPortal} from 'react-dom';
import {useOverlayLayer} from './useOverlayLayer';
import {restoreControlFocus} from '../native/restoreControlFocus';
import {joinClassNames} from './primitives';
import {
    type PopupAnchor,
    popupAnchorElement,
    usePopupOutsideClick,
    usePopupPosition,
} from './usePopupPosition';
import {usePresentationDocument} from '../native/NativePresentation';

type PopupProps = PropsWithChildren<{
    open: boolean;
    placement?: string | string[];
    anchorRef?: RefObject<PopupAnchor | null>;
    anchorElement?: PopupAnchor | null;
    onOpenChange?: (open: boolean) => void;
    onClose?: (restoreFocus?: boolean) => void;
    hasArrow?: boolean;
    allowOverflow?: boolean;
    className?: string;
    interactionBoundaryId?: string;
    focusOnOpen?: boolean;
    restoreFocus?: boolean;
    focusAnchorRef?: RefObject<HTMLElement | null>;
}>;

const popupFocusAnchor = (
    ref: PopupProps['focusAnchorRef'],
    anchor: PopupAnchor | null | undefined,
) => {
    if (ref) return ref.current;
    return popupAnchorElement(anchor);
};

export const Popup = ({
    open,
    placement = 'bottom-start',
    anchorRef,
    anchorElement,
    onOpenChange,
    onClose,
    allowOverflow = false,
    children,
    className,
    interactionBoundaryId,
    focusOnOpen = false,
    restoreFocus = false,
    focusAnchorRef,
}: PopupProps) => {
    const resolvedPlacement = Array.isArray(placement)
        ? (placement[0] ?? 'bottom-start')
        : placement;
    const anchor = anchorElement ?? anchorRef?.current;
    const presentationDocument = usePresentationDocument();
    const owner = popupAnchorElement(anchor)?.ownerDocument ?? presentationDocument;
    const popupRef = useRef<HTMLDivElement>(null);
    const glassMaterial = useLiquidGlassMaterial(open);
    const controlledRestore = useRef(true);
    const focusAnchor = popupFocusAnchor(focusAnchorRef, anchor);
    useEffect(() => {
        if (open) controlledRestore.current = true;
    }, [open]);
    const close = useCallback(
        (restore = true) => {
            controlledRestore.current = restore;
            if (restore && restoreFocus && focusAnchor?.isConnected) {
                restoreControlFocus(focusAnchor);
                controlledRestore.current = false;
            }
            onOpenChange?.(false);
            onClose?.(restore);
        },
        [onClose, onOpenChange, restoreFocus, focusAnchor],
    );
    const style = usePopupPosition(open, anchor, resolvedPlacement, popupRef, close);
    useOverlayLayer({
        open,
        onClose: close,
        ref: popupRef,
        // Coordinate anchors position menus but cannot own DOM/native controls.
        anchor: popupAnchorElement(anchor),
        autoFocus: focusOnOpen,
        restoreFocus: () => restoreFocus && controlledRestore.current,
        returnFocusTarget: focusAnchor,
    });
    usePopupOutsideClick(open, anchor, popupRef, close, interactionBoundaryId);
    if (!open || typeof document === 'undefined') return null;
    return createPortal(
        <div
            ref={popupRef}
            data-glass-material={glassMaterial || undefined}
            tabIndex={-1}
            className={joinClassNames('dg-popup', className)}
            style={allowOverflow ? {...style, overflowX: 'visible', overflowY: 'visible'} : style}
            role="presentation"
        >
            {children}
        </div>,
        owner.body,
    );
};
