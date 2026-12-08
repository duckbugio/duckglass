import {type ReactNode} from 'react';
import {Dialog} from '../../core/overlays';
import {Text} from '../../core/primitives';
import './ConfirmDialog.scss';

export type ConfirmDialogProps = {
    open: boolean;
    className?: string;
    title: string;
    message?: ReactNode;
    /** Extra body content below the message, such as a field the action needs. */
    children?: ReactNode;
    confirmLabel: string;
    /** Replaces the confirm button, for an action with its own control. */
    confirmAction?: ReactNode;
    /** Destructive by default; `primary` for a positive confirmation. */
    confirmTone?: 'danger' | 'primary';
    cancelLabel: string;
    closeLabel?: string;
    loading?: boolean;
    confirmDisabled?: boolean;
    error?: string | null;
    onConfirm: () => void;
    onOpenChange: (open: boolean) => void;
    onExited?: () => void;
};

/** Controlled confirmation; `ConfirmDeleteModal` adds async state on top of it. */
export const ConfirmDialog = ({
    open,
    className,
    title,
    message,
    children,
    confirmLabel,
    confirmAction,
    confirmTone = 'danger',
    cancelLabel,
    closeLabel,
    loading = false,
    confirmDisabled = false,
    error,
    onConfirm,
    onOpenChange,
    onExited,
}: ConfirmDialogProps) => {
    const close = () => onOpenChange(false);
    return (
        <Dialog
            open={open}
            className={[className, confirmTone === 'danger' && 'dg-confirm-dialog--danger']
                .filter(Boolean)
                .join(' ')}
            onClose={close}
            onExited={onExited}
            size="s"
            // A confirmation answers with its two buttons; a close control would be a third.
            closeButton={false}
            closeLabel={closeLabel}
            disableOutsideClick={loading}
            disableVisuallyHiddenDismiss={loading}
        >
            <Dialog.Header caption={title} />
            {message || children || error ? (
                <Dialog.Body>
                    {message ? (
                        <Text as="div" variant="body-2" color="secondary">
                            {message}
                        </Text>
                    ) : null}
                    {children}
                    {error ? (
                        <Text
                            as="div"
                            variant="body-2"
                            color="danger"
                            role="alert"
                            style={{marginTop: message ? 8 : 0}}
                        >
                            {error}
                        </Text>
                    ) : null}
                </Dialog.Body>
            ) : null}
            <Dialog.Footer
                onClickButtonCancel={close}
                onClickButtonApply={onConfirm}
                textButtonApply={confirmLabel}
                textButtonCancel={cancelLabel}
                // With no close control the cancel button is the way back on every device.
                showCancelInSheet
                applyAction={confirmAction}
                loading={loading}
                propsButtonCancel={{disabled: loading, size: 'lg'}}
                propsButtonApply={{disabled: confirmDisabled, tone: confirmTone, size: 'lg'}}
            />
        </Dialog>
    );
};
