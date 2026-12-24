import {
    type CSSProperties,
    type PropsWithChildren,
    type ReactNode,
    useEffect,
    useId,
    useRef,
    useState,
} from 'react';
import {createPortal} from 'react-dom';
import {
    NativeGlassHeaderSlotContext,
    NativeGlassScrollContext,
} from '../native/NativeGlassScrollContent';
import {NativeSemanticSurfaceContext} from '../native/nativeSemanticSurface';
import {useNativePresentationSurface, usePresentationDocument} from '../native/NativePresentation';
import {useLiquidGlassMaterial} from '../lib/useLiquidGlassMaterial';
import {DialogTitleContext} from './dialogParts';
import {type NativeBackground, useOverlayLayer} from './useOverlayLayer';
import {joinClassNames} from './primitives';

export type OverlaySurfaceProps = PropsWithChildren<{
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    className?: string;
    contentClassName?: string;
    contentOverflow?: string;
    style?: CSSProperties;
    title?: ReactNode;
    nativeBackground?: NativeBackground;
    /** The iOS sheet exposes its current clip and backdrop to native controls behind it. */
    nativeMotion?: boolean;
    disableBodyScrollLock?: boolean;
    focusSurface?: boolean;
    disableOutsideClick?: boolean;
    disableVisuallyHiddenDismiss?: boolean;
    onTransitionInComplete?: () => void;
    /** A modal layer (inert page, scroll lock, focus); false while a finger drags it in. */
    modal?: boolean;
}>;

/**
 * A layer leaves the page it was opened from. Opened from a header button, its own controls (its
 * close) are not that header's: registered there, they were never drawn.
 */
const OwnLayer = ({children}: PropsWithChildren) => (
    <NativeGlassScrollContext value={false}>
        <NativeGlassHeaderSlotContext value={undefined}>
            <NativeSemanticSurfaceContext value={null}>{children}</NativeSemanticSurfaceContext>
        </NativeGlassHeaderSlotContext>
    </NativeGlassScrollContext>
);

/** Portal, focus, scroll lock and Escape shared by Dialog and Drawer; not a dialog by itself. */
export const OverlaySurface = ({
    open = true,
    onOpenChange,
    className,
    contentClassName,
    style,
    title,
    children,
    disableOutsideClick,
    disableVisuallyHiddenDismiss,
    onTransitionInComplete,
    disableBodyScrollLock,
    focusSurface,
    nativeBackground,
    nativeMotion,
    modal = true,
}: OverlaySurfaceProps) => {
    const close = () => onOpenChange?.(false);
    const surfaceRef = useRef<HTMLDivElement>(null);
    const portalDocument = usePresentationDocument();
    useNativePresentationSurface(surfaceRef, open);
    const glassMaterial = useLiquidGlassMaterial(open);
    const titleId = useId();
    const [hasHeader, setHasHeader] = useState(false);
    const captureFocus = useOverlayLayer({
        open,
        onClose: close,
        ref: surfaceRef,
        modal,
        nativeBackground: modal ? nativeBackground : 'visible',
        dismissible: !disableVisuallyHiddenDismiss,
        lockScroll: modal && !disableBodyScrollLock,
        autoFocus: modal,
        restoreFocus: modal,
    });
    const transitionCallback = useRef(onTransitionInComplete);
    transitionCallback.current = onTransitionInComplete;
    useEffect(() => {
        if (open) transitionCallback.current?.();
    }, [open]);
    if (!open || typeof document === 'undefined') return null;
    return createPortal(
        <OwnLayer>
            <div
                className={joinClassNames('dg-modal', className)}
                data-glass-material={glassMaterial || undefined}
                style={style}
                role="presentation"
                onMouseDown={(event) => {
                    if (event.target === event.currentTarget && !disableOutsideClick) close();
                }}
            >
                <div
                    className={joinClassNames('dg-modal__surface', contentClassName)}
                    data-glass-material={glassMaterial || undefined}
                    ref={surfaceRef}
                    onFocusCapture={captureFocus}
                    tabIndex={-1}
                    data-overlay-initial-focus={focusSurface ? '' : undefined}
                    data-native-glass-sheet={nativeMotion ? '' : undefined}
                    role="dialog"
                    aria-labelledby={typeof title !== 'string' && hasHeader ? titleId : undefined}
                    aria-modal={modal ? 'true' : undefined}
                    aria-label={typeof title === 'string' ? title : undefined}
                >
                    <DialogTitleContext.Provider value={{id: titleId, register: setHasHeader}}>
                        {children}
                    </DialogTitleContext.Provider>
                </div>
            </div>
        </OwnLayer>,
        portalDocument.body,
    );
};
