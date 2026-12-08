import {type ReactNode, useEffect, useState} from 'react';
import {ConfirmDialog} from '../ConfirmDialog/ConfirmDialog';
import {t as tt} from '../../intl';

export type ConfirmDeleteModalProps = {
    open: boolean;
    children?: ReactNode;
    confirmDisabled?: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
    /** Text of the delete button, such as "Delete" */
    confirmText?: string;
    /** Text of the cancellation button */
    cancelText?: string;
    /** Destructive by default, like the platform's own confirmations; `primary` for a positive one. */
    confirmTone?: 'danger' | 'primary';
    /** Convert an error message (e.g. for localization) */
    mapError?: (message: string) => string;
};

/**
 * A confirmation is the kit's bottom sheet on every platform, the same for ending, deleting
 * or any other decision; never the centred system alert.
 */
export function ConfirmDeleteModal({
    open,
    children,
    confirmDisabled = false,
    onOpenChange,
    title,
    message,
    onConfirm,
    confirmText,
    cancelText,
    confirmTone = 'danger',
    mapError,
}: ConfirmDeleteModalProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (open) setError(null);
    }, [open]);

    const confirmLabel = confirmText ?? tt('common.delete');
    const cancelLabel = cancelText ?? tt('common.cancel');
    const handleConfirm = async () => {
        if (confirmDisabled || loading) return;
        try {
            setLoading(true);
            setError(null);
            await onConfirm();
            onOpenChange(false);
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        } finally {
            setLoading(false);
        }
    };

    return (
        <ConfirmDialog
            open={open}
            title={title}
            message={message}
            confirmLabel={confirmLabel}
            confirmTone={confirmTone}
            cancelLabel={cancelLabel}
            loading={loading}
            confirmDisabled={confirmDisabled}
            error={error && mapError ? mapError(error) : error}
            onConfirm={handleConfirm}
            onOpenChange={onOpenChange}
        >
            {children}
        </ConfirmDialog>
    );
}
