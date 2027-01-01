import {FloatingTooltip, type FloatingTooltipProps} from '../components/FloatingTooltip';
import '../components/FloatingTooltip/FloatingTooltip.scss';
import {
    type CSSProperties,
    type PropsWithChildren,
    type ReactNode,
    useCallback,
    useId,
    useRef,
    useState,
} from 'react';
import {createPortal} from 'react-dom';
import {useLiquidGlass} from '../appearance/index';
import {getCompactMediaQuery} from '../layout/breakpoints';
import {detectPlatform} from '../platform/platform';
import {
    ContextualDialogContent,
    DialogBody,
    DialogCancelButton,
    DialogControls,
    DialogExit,
    DialogFooter,
    DialogHeader,
    useDialogExit,
} from './dialogParts';
import {DialogSheetContext} from './dialogSheetContext';
import {useOverlayLayer} from './useOverlayLayer';
import {joinClassNames} from './primitives';
import {useDrawerPresence} from './useDrawerPresence';
import {useDialogSheet} from './useDialogSheet';
import {defaultSheetMode, resolveDialogOptions, sheetClassNames} from './dialogSheetOptions';
import {useTabletNativeSheet} from './useTabletNativeSheet';
import {useMediaQuery} from '../lib/useMediaQuery';
import {useSheetMotion} from '../lib/motion/useSheetMotion';
import {useNativeGlassActive} from '../native/useNativeGlassActive';
import {usePopupOutsideClick, usePopupPosition} from './usePopupPosition';
import {useTooltipInteractions} from './useTooltipInteractions';
export {Menu} from './menu';
export {Popup} from './popup';
import {NativePresentation, useNativeSheet} from '../native/NativePresentation';
import {isTauriShell} from '../platform/isTauriShell';
import {DialogAutofillGuard} from './dialogForm';
import {OverlaySurface, type OverlaySurfaceProps} from './overlaySurface';

export type DialogProps = Omit<OverlaySurfaceProps, 'open' | 'onOpenChange' | 'title'> & {
    open: boolean;
    onClose: () => void;
    /** Fires after an opened dialog finishes its controlled exit and removes its content. */
    onExited?: () => void;
    size?: string | number;
    title?: string;
    /**
     * `{minimize}`: the dialog keeps running when put away (a call), so the leading
     * control is a chevron down with that label, as Apple's players and calls do.
     */
    closeLabel?: string | {minimize: string};
    /** The leading control returns to the previous step of a flow. */
    backButton?: boolean;
    /** `false`: no close control; a confirmation answers with its own buttons. */
    closeButton?: boolean;
    /** What the leading control does in a multi-step flow; other dismissals still close it. */
    onBack?: () => void;
    /** Phone presentation; large dialogs fill the width below the top safe area. */
    sheetMode?: 'compact' | 'large';
    /** Allow a compact sheet to expand to the large detent by dragging. */
    expandable?: boolean;
    /** Ask React before a system swipe dismisses a guarded or unsaved form. */
    nativeDismissGuard?: boolean;
};

/** Where a dialog docks to the bottom edge (the phone layout) and becomes a sheet. */
const SHEET_QUERY = getCompactMediaQuery();

const DialogBase = ({
    open,
    onClose,
    onExited,
    size: rawSize,
    title,
    closeLabel,
    backButton,
    closeButton = true,
    onBack,
    sheetMode: rawSheetMode,
    expandable: rawExpandable,
    nativeDismissGuard: rawNativeDismissGuard,
    nativeBackground,
    children,
    ...modalProps
}: DialogProps) => {
    const elasticGlass = useLiquidGlass();
    const {size, sheetMode, expandable, nativeDismissGuard} = resolveDialogOptions({
        open,
        onClose,
        size: rawSize,
        sheetMode: rawSheetMode,
        expandable: rawExpandable,
        nativeDismissGuard: rawNativeDismissGuard,
    });
    const nativeSheetState = useNativeSheet();
    const nativeSheet = nativeSheetState.active;
    const sheet = useMediaQuery(SHEET_QUERY) || nativeSheet;
    const dialogRef = useRef<HTMLElement>(null);
    const mounted = useDialogSheet({
        open: open || nativeSheetState.closing,
        enabled: sheet && !nativeSheet,
        elasticEntrance: elasticGlass,
        expandable: sheetMode === 'compact' && expandable,
        dismissible: !modalProps.disableOutsideClick,
        controlled: nativeDismissGuard,
        onDismiss: onClose,
        dialogRef,
    });
    return (
        <OverlaySurface
            {...modalProps}
            className={joinClassNames(
                modalProps.className,
                sheetClassNames(sheet, sheetMode, expandable, elasticGlass),
                nativeSheet && 'dg-modal--native-sheet',
            )}
            open={mounted}
            focusSurface={modalProps.focusSurface ?? sheet}
            nativeBackground={nativeBackground ?? (sheet ? 'visible' : 'dimmed')}
            nativeMotion={sheet && detectPlatform() === 'ios'}
            onOpenChange={(next) => !next && onClose()}
            title={title}
        >
            <section ref={dialogRef} className="dg-dialog" data-size={size}>
                {closeButton && (
                    <DialogControls
                        {...{sheet, backButton, closeLabel, onBack, onClose}}
                        disabled={modalProps.disableVisuallyHiddenDismiss}
                    />
                )}
                <DialogSheetContext value={sheet}>{children}</DialogSheetContext>
                {onExited && <DialogExit onExited={onExited} />}
            </section>
        </OverlaySurface>
    );
};

const DialogShell = (props: DialogProps) => {
    const handleExit = useDialogExit(props.open, props.onExited);
    return (
        <NativePresentation
            open={props.open}
            sheet={{
                mode: props.sheetMode ?? defaultSheetMode(props.size ?? 'm'),
                expandable: Boolean(props.expandable),
                dismissible: !props.disableOutsideClick,
                controlled: Boolean(props.nativeDismissGuard),
            }}
            onDismiss={props.onClose}
        >
            <DialogBase {...props} onExited={props.onExited ? handleExit : undefined} />
        </NativePresentation>
    );
};

export type DialogFormProps = Omit<DialogProps, 'title' | 'open' | 'onClose' | 'size'> & {
    title: string;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    size?: 'm' | 'l';
};

/** A titled form in the same dialog shell. */
const DialogForm = ({title, children, onOpenChange, open = true, ...props}: DialogFormProps) => (
    <DialogShell {...props} open={open} title={title} onClose={() => onOpenChange?.(false)}>
        <DialogHeader caption={title} />
        <DialogBody>
            <DialogAutofillGuard />
            {children}
        </DialogBody>
    </DialogShell>
);

export const Dialog = Object.assign(DialogShell, {
    Form: DialogForm,
    Header: DialogHeader,
    Body: DialogBody,
    Footer: DialogFooter,
    CancelButton: DialogCancelButton,
});

const DrawerBase = ({
    open,
    onOpenChange,
    onExited,
    placement = 'right',
    size,
    backdrop = 'dimmed',
    exitDuration,
    nativeBackground = 'visible',
    variant = 'layer',
    title,
    backButton,
    onBack,
    modal = true,
    children,
    ...header
}: PropsWithChildren<
    Pick<DialogProps, 'open' | 'title' | 'modal' | 'nativeBackground' | 'onExited'> &
        Pick<DialogProps, 'nativeDismissGuard' | 'backButton' | 'onBack'> & {
            headerActions?: ReactNode;
            subtitle?: ReactNode;
            onOpenChange: (open: boolean) => void;
            placement?: string;
            size?: string | number;
            backdrop?: 'dimmed' | 'clear';
            /**
             * `panel`: an entity beside the list it was opened from. On a wide window it is a card
             * of `size` at the right edge and the page stays in view; a phone keeps its sheet.
             */
            variant?: 'layer' | 'panel';
            exitDuration?: number;
        }
>) => {
    const {mounted, entered} = useDrawerPresence(open, exitDuration);
    // The drawer is the Modal surface's only child; its native close controls follow the sheet.
    const drawerRef = useRef<HTMLElement>(null);
    const nativeGlass = useNativeGlassActive();
    const contextual = placement !== 'left' && Boolean(title);
    useSheetMotion(() => drawerRef.current?.parentElement ?? null, entered, nativeGlass);
    const drawerSize = typeof size === 'number' ? `${size}px` : size;
    const style = drawerSize ? ({'--dg-drawer-size': drawerSize} as CSSProperties) : undefined;
    return (
        <OverlaySurface
            open={mounted}
            modal={modal}
            nativeBackground={nativeBackground}
            nativeMotion={placement !== 'left'}
            title={title}
            onOpenChange={onOpenChange}
            className={joinClassNames(
                'dg-drawer-backdrop',
                `dg-drawer-backdrop--${placement}`,
                `dg-drawer-backdrop--${backdrop}`,
                variant === 'panel' && 'dg-drawer-backdrop--panel',
                entered && 'dg-drawer-backdrop--open',
            )}
            contentClassName="dg-drawer-surface"
            style={style}
        >
            <aside
                ref={drawerRef}
                className={joinClassNames('dg-drawer', contextual && 'dg-drawer--contextual')}
                data-placement={placement}
                data-size={size}
                tabIndex={-1}
                data-overlay-initial-focus
            >
                {contextual ? (
                    <ContextualDialogContent
                        {...{title, backButton, subtitle: header.subtitle}}
                        actions={header.headerActions}
                        onBack={onBack}
                        onClose={() => onOpenChange(false)}
                    >
                        {children}
                    </ContextualDialogContent>
                ) : (
                    children
                )}
            </aside>
            {onExited && <DialogExit onExited={onExited} />}
        </OverlaySurface>
    );
};

const DrawerSheet = ({
    fallback,
    ...props
}: Parameters<typeof DrawerBase>[0] & {fallback: boolean}) => {
    const nativeSheet = useNativeSheet();
    if (fallback && !nativeSheet.active) return <DrawerBase {...props} />;
    const header = {title: props.title, subtitle: props.subtitle, actions: props.headerActions};
    return (
        <DialogBase
            open={props.open}
            onClose={() => props.onOpenChange(false)}
            onExited={props.onExited}
            title={props.title}
            backButton={props.backButton}
            onBack={props.onBack}
            modal={props.modal}
            size="l"
            nativeBackground={props.nativeBackground}
            nativeDismissGuard={props.nativeDismissGuard}
            className={`dg-modal--contextual${props.variant === 'panel' ? ' dg-modal--panel' : ''}`}
        >
            <ContextualDialogContent {...header}>{props.children}</ContextualDialogContent>
        </DialogBase>
    );
};

export const Drawer = (props: Parameters<typeof DrawerBase>[0]) => {
    const phone = useMediaQuery(SHEET_QUERY);
    const shell = isTauriShell() && detectPlatform() === 'ios';
    const candidate = !phone && props.placement !== 'left' && shell;
    const nativeSheet = useTabletNativeSheet(candidate, shell);
    const handleExit = useDialogExit(props.open, props.onExited);
    const drawer = {...props, onExited: props.onExited ? handleExit : undefined};
    if (candidate && nativeSheet === null) return null;
    if (props.placement !== 'left' && (phone || (candidate && nativeSheet)))
        return (
            <NativePresentation
                open={props.open}
                sheet={{
                    mode: 'large',
                    expandable: false,
                    dismissible: true,
                    controlled: Boolean(props.nativeDismissGuard),
                }}
                onDismiss={() => props.onOpenChange(false)}
            >
                <DrawerSheet {...drawer} fallback={candidate} />
            </NativePresentation>
        );
    return props.placement === 'left' ? (
        <DrawerBase {...drawer} />
    ) : (
        <NativePresentation open={props.open}>
            <DrawerBase {...drawer} />
        </NativePresentation>
    );
};

const InteractiveTooltip = ({
    content,
    openDelay = 250,
    closeDelay = 80,
    placement = 'top',
    interactiveLabel,
    children,
}: PropsWithChildren<{
    content: ReactNode;
    openDelay?: number;
    closeDelay?: number;
    placement?: string;
    interactiveLabel?: string;
}>) => {
    const [open, setOpen] = useState(false);
    const anchorRef = useRef<HTMLSpanElement>(null);
    const tooltipRef = useRef<HTMLDivElement>(null);
    const id = useId();
    const close = useCallback(() => setOpen(false), []);
    const resolvedPlacement = placement.includes('-') ? placement : `${placement}-center`;
    const style = usePopupPosition(open, anchorRef.current, resolvedPlacement, tooltipRef, close);
    useOverlayLayer({open, onClose: close, ref: tooltipRef});
    usePopupOutsideClick(open && Boolean(interactiveLabel), anchorRef.current, tooltipRef, close);
    const {schedule, contains, leave} = useTooltipInteractions({
        anchorRef,
        tooltipRef,
        onOpenChange: setOpen,
        interactive: Boolean(interactiveLabel),
        closeDelay,
    });
    return (
        <span
            ref={anchorRef}
            className="dg-tooltip-anchor"
            aria-describedby={open ? id : undefined}
            onMouseEnter={() => schedule(true, openDelay)}
            onMouseLeave={leave}
            onFocus={() => schedule(true, openDelay)}
            onBlur={(event) => {
                if (interactiveLabel && contains(event.relatedTarget)) return;
                schedule(false, closeDelay);
            }}
        >
            {children}
            {open && typeof document !== 'undefined'
                ? createPortal(
                      <div
                          ref={tooltipRef}
                          id={id}
                          className={joinClassNames(
                              'dg-tooltip',
                              interactiveLabel && 'dg-tooltip--interactive',
                          )}
                          style={style}
                          role={interactiveLabel ? 'dialog' : 'tooltip'}
                          aria-label={interactiveLabel}
                          onMouseEnter={interactiveLabel ? () => schedule(true, 0) : undefined}
                          onMouseLeave={interactiveLabel ? leave : undefined}
                      >
                          {content}
                      </div>,
                      anchorRef.current?.ownerDocument.body ?? document.body,
                  )
                : null}
        </span>
    );
};

const tooltipPlacement = (placement = '') =>
    (['left', 'right', 'bottom'] as const).find((side) => placement.startsWith(side)) ?? 'auto';

type TooltipProps = Omit<Parameters<typeof InteractiveTooltip>[0], 'content'> &
    Pick<FloatingTooltipProps, 'anchorSelector' | 'content' | 'contentClassName'> & {
        /** Lays out the anchor in its place; the tooltip's own look is not a caller's choice. */
        className?: string;
    };

/** `anchorSelector` lets one tooltip describe many small parts, such as progress steps. */
export const Tooltip = ({anchorSelector, className, contentClassName, ...props}: TooltipProps) =>
    props.interactiveLabel && typeof props.content !== 'function' ? (
        <InteractiveTooltip {...props} content={props.content} />
    ) : (
        <FloatingTooltip
            content={props.content}
            anchorSelector={anchorSelector}
            openDelay={props.openDelay}
            placement={tooltipPlacement(props.placement)}
            className={joinClassNames('dg-tooltip-anchor', className)}
            contentClassBase="dg-tooltip"
            contentClassName={contentClassName}
        >
            {props.children}
        </FloatingTooltip>
    );

export const Disclosure = ({
    summary,
    className,
    defaultOpen,
    children,
}: PropsWithChildren<{summary: ReactNode; className?: string; defaultOpen?: boolean}>) => (
    <details className={joinClassNames('dg-disclosure', className)} open={defaultOpen}>
        <summary>{summary}</summary>
        <div className="dg-disclosure__content">{children}</div>
    </details>
);
