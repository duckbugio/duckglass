import {
    type ComponentProps,
    type HTMLAttributes,
    type PropsWithChildren,
    type ReactNode,
    createContext,
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useRef,
} from 'react';
export const DialogTitleContext = createContext<
    {id: string; register: (visible: boolean) => void} | undefined
>(undefined);
import {Button} from './controls';
import {joinClassNames} from './primitives';
import {icons} from '@duckbugio/glass-icons';
import {ArrowLeft, ChevronDown, ChevronLeft, X} from '../lib/icons';
import {IconButton} from './Button';
import {DialogSheetContext} from './dialogSheetContext';
import {markScrolledUnderHeader} from './sheetScrollEdge';
import {t} from '../intl';

export function DialogLeadingControl({
    sheet,
    backButton,
    step,
    closeLabel,
    disabled,
    onClose,
}: {
    sheet: boolean;
    backButton?: boolean;
    /** A Back beside the close control (a nested step), not instead of it. */
    step?: boolean;
    closeLabel?: string | {minimize: string};
    disabled?: boolean;
    onClose: () => void;
}) {
    const minimize = typeof closeLabel === 'object' && !backButton;
    // A sheet goes back as any iOS page does, by a chevron.
    const Back = sheet ? ChevronLeft : ArrowLeft;
    let Icon = backButton ? Back : X;
    if (minimize) Icon = ChevronDown;
    // The system control draws the matching SF Symbol: chevron.left for Back.
    const symbol = backButton && !minimize ? icons.chevronLeft : Icon.glassIcon;
    const label = typeof closeLabel === 'object' ? closeLabel.minimize : closeLabel;
    return (
        <IconButton
            className={backButton && step ? 'dg-dialog__back' : 'dg-dialog__close'}
            native={sheet ? symbol : undefined}
            aria-label={label ?? t(backButton ? 'common.back' : 'common.close')}
            disabled={disabled}
            onClick={onClose}
        >
            <Icon size={Icon === ChevronLeft ? 22 : 18} aria-hidden="true" />
        </IconButton>
    );
}

/** The portal unmounts after the native lease or web spring has completed. */
export const DialogExit = ({onExited}: {onExited: () => void}) => {
    useEffect(() => onExited, [onExited]);
    return null;
};

export function useDialogExit(open: boolean, onExited?: () => void) {
    const owner = useRef(false);
    const latest = useRef({open, onExited});
    latest.current = {open, onExited};
    useLayoutEffect(() => {
        owner.current = true;
        return () => {
            owner.current = false;
        };
    }, []);
    return useCallback(() => {
        if (owner.current && !latest.current.open) latest.current.onExited?.();
    }, []);
}

export const DialogHeader = ({
    caption,
    subtitle,
    actions,
    children,
}: {
    caption?: ReactNode;
    /** A second, quiet line under the title, such as who is in a call. */
    subtitle?: ReactNode;
    /** Controls of the open step, at the trailing edge. */
    actions?: ReactNode;
    children?: ReactNode;
}) => {
    const context = useContext(DialogTitleContext);
    const register = context?.register;
    useEffect(() => {
        register?.(true);
        return () => register?.(false);
    }, [register]);
    return (
        <header className="dg-dialog__header">
            {subtitle ? (
                <div className="dg-dialog__titles">
                    <h2 id={context?.id}>{caption ?? children}</h2>
                    <p className="dg-dialog__subtitle">{subtitle}</p>
                </div>
            ) : (
                <h2 id={context?.id}>{caption ?? children}</h2>
            )}
            {actions ? <div className="dg-dialog__header-actions">{actions}</div> : null}
        </header>
    );
};

/** `cover`: a picture across the dialog's whole width, drawn up to its top edge under the header. */
export const DialogBody = ({
    children,
    cover,
    onScroll,
    onScrollCapture,
    className,
}: PropsWithChildren<
    Pick<HTMLAttributes<HTMLDivElement>, 'onScroll' | 'onScrollCapture' | 'className'> & {
        cover?: ReactNode;
    }
>) => (
    <div
        className={joinClassNames('dg-dialog__body', className)}
        onScroll={(event) => {
            markScrolledUnderHeader(event);
            onScroll?.(event);
        }}
        onScrollCapture={onScrollCapture}
    >
        {cover && <div className="dg-dialog__cover">{cover}</div>}
        {children}
    </div>
);

/**
 * The controls of a dialog's header line. A nested step (`backButton` with `onBack`) has Back
 * leading and close trailing, as a pushed page in an iOS sheet; `backButton` alone turns the one
 * control into Back (a flow that returns to its previous step instead of closing).
 */
export const DialogControls = ({
    sheet,
    backButton,
    onBack,
    onClose,
    ...rest
}: Omit<ComponentProps<typeof DialogLeadingControl>, 'step'> & {onBack?: () => void}) =>
    backButton && onBack ? (
        <>
            <DialogLeadingControl {...rest} sheet={sheet} backButton step onClose={onBack} />
            <DialogLeadingControl {...rest} sheet={sheet} onClose={onClose} />
        </>
    ) : (
        <DialogLeadingControl {...rest} sheet={sheet} backButton={backButton} onClose={onClose} />
    );

export const ContextualDialogContent = ({
    title,
    subtitle,
    actions,
    onClose,
    onBack,
    backButton,
    children,
}: PropsWithChildren<{
    title?: string;
    subtitle?: ReactNode;
    actions?: ReactNode;
    onClose?: () => void;
    onBack?: () => void;
    backButton?: boolean;
}>) => (
    <>
        {onClose && (
            <DialogControls sheet backButton={backButton} onBack={onBack} onClose={onClose} />
        )}
        {title && <DialogHeader caption={title} subtitle={subtitle} actions={actions} />}
        {/* The header's hairline shows only while content is scrolled under it (build 1363). */}
        <DialogBody className="dg-contextual-body" onScrollCapture={markScrolledUnderHeader}>
            {children}
        </DialogBody>
    </>
);

/** A plain Cancel or Close repeats the sheet's close control; a named choice ("Later") does not. */
const repeatsClose = (label: ReactNode) =>
    label === t('common.cancel') || label === t('common.close');

/** A sheet drops a plain Cancel, its close control repeats it; a step inside the sheet keeps it. */
export const DialogCancelButton = ({
    className,
    showInSheet = false,
    ...props
}: ComponentProps<typeof Button> & {showInSheet?: boolean}) => {
    const sheet = useContext(DialogSheetContext);
    if (sheet && !showInSheet && repeatsClose(props.children)) return null;
    return (
        <Button
            {...props}
            tone="secondary"
            className={joinClassNames('dg-ui-button--dialog-cancel', className)}
        />
    );
};

type DialogFooterProps = PropsWithChildren<{
    onClickButtonCancel?: () => void;
    onClickButtonApply?: () => void;
    textButtonApply?: ReactNode;
    applyAction?: ReactNode;
    textButtonCancel?: ReactNode;
    showCancelInSheet?: boolean;
    loading?: boolean;
    propsButtonApply?: ComponentProps<typeof Button>;
    propsButtonCancel?: ComponentProps<typeof Button>;
}>;

export const DialogFooter = ({
    children,
    onClickButtonCancel,
    onClickButtonApply,
    textButtonApply,
    applyAction,
    textButtonCancel,
    showCancelInSheet = false,
    loading,
    propsButtonApply,
    propsButtonCancel,
}: DialogFooterProps) => {
    const sheet = useContext(DialogSheetContext);
    const cancel =
        textButtonCancel && (!sheet || showCancelInSheet || !repeatsClose(textButtonCancel));
    if (!children && !cancel && !textButtonApply && !applyAction) return null;
    return (
        <footer className="dg-dialog__footer">
            {children ?? (
                <>
                    {cancel ? (
                        <DialogCancelButton
                            showInSheet
                            onClick={onClickButtonCancel}
                            {...propsButtonCancel}
                        >
                            {textButtonCancel}
                        </DialogCancelButton>
                    ) : null}
                    {applyAction ??
                        (textButtonApply ? (
                            <Button
                                tone="primary"
                                onClick={onClickButtonApply}
                                loading={loading}
                                {...propsButtonApply}
                            >
                                {textButtonApply}
                            </Button>
                        ) : null)}
                </>
            )}
        </footer>
    );
};
