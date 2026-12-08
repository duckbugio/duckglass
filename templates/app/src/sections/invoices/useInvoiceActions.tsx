import {icons} from '@duckbug/glass-icons';
import {t} from '@duckbug/glass-intl';
import {useSheet} from '@duckbug/glass-shell';
import {ConfirmDeleteModal, type MenuItem, copyToClipboard} from '@duckbug/glass-ui';
import {type ReactNode, useMemo, useState} from 'react';
import {type Invoice, deleteInvoice, markPaid} from './data';
import {invoiceSheet} from './sheets';

type Place = 'row' | 'sheet';

/** Builds the groups, drops the empty ones and joins them with separators. */
const joinGroups = (groups: MenuItem[][]): MenuItem[] =>
    groups
        .filter((group) => group.length > 0)
        .flatMap((group, index) =>
            index ? [{id: `separator-${index}`, type: 'separator' as const}, ...group] : group,
        );

const reasonNotPayable = (invoice: Invoice) => {
    if (invoice.status === 'paid') return t('invoice.reason.paid');
    if (invoice.status === 'draft') return t('invoice.reason.draft');
    return undefined;
};

type Run = {
    open: () => void;
    copyLink: () => void;
    markPaid: () => void;
    remind: () => void;
    download: () => void;
    remove: () => void;
};

/**
 * The menu of one invoice, in the fixed group order: open, share, change state, export,
 * destructive. An action that cannot run now is disabled with its reason, never hidden; the only
 * difference by place is "Open", which names the row's own action.
 */
export function invoiceItems(invoice: Invoice, place: Place, run: Run): MenuItem[] {
    const notPayable = reasonNotPayable(invoice);
    const remindable = invoice.status === 'due' || invoice.status === 'overdue';
    const draft = invoice.status === 'draft';
    return joinGroups([
        place === 'row'
            ? [{id: 'open', text: t('invoice.open'), icon: icons.open, action: run.open}]
            : [],
        [{id: 'copyLink', text: t('invoice.copyLink'), icon: icons.copy, action: run.copyLink}],
        [
            {
                id: 'markPaid',
                text: t('invoice.markPaid'),
                icon: icons.circleCheck,
                disabled: Boolean(notPayable),
                description: notPayable,
                action: run.markPaid,
            },
            {
                id: 'remind',
                text: t('invoice.remind'),
                icon: icons.flag,
                disabled: !remindable,
                description: remindable ? undefined : t('invoice.reason.notDue'),
                action: run.remind,
            },
        ],
        [
            {
                id: 'download',
                text: t('invoice.download'),
                icon: icons.arrowDown,
                disabled: draft,
                description: draft ? t('invoice.reason.noPdf') : undefined,
                action: run.download,
            },
        ],
        [
            {
                id: 'delete',
                text: t('invoice.delete'),
                icon: icons.delete,
                theme: 'danger',
                action: run.remove,
            },
        ],
    ]);
}

/**
 * The invoice's one items builder: the row's "…" and long press and the sheet's "…" all call
 * it. Delete is confirmed in one dialog (`overlays`, rendered next to the menu).
 */
export function useInvoiceActions(
    invoice: Invoice,
    place: Place,
): {items: MenuItem[]; overlays: ReactNode} {
    const sheet = useSheet(invoiceSheet);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const items = useMemo(
        () =>
            invoiceItems(invoice, place, {
                open: () => sheet.open(invoice.id),
                copyLink: () =>
                    copyToClipboard(new URL(sheet.href(invoice.id), window.location.href).href),
                markPaid: () => markPaid(invoice),
                // The mock backend sends and renders nothing.
                remind: () => undefined,
                download: () => undefined,
                remove: () => setConfirmDelete(true),
            }),
        [invoice, place, sheet],
    );
    const overlays = (
        <ConfirmDeleteModal
            open={confirmDelete}
            onOpenChange={setConfirmDelete}
            title={t('invoice.deleteTitle', {id: invoice.id})}
            message={t('invoice.deleteMessage')}
            confirmText={t('invoice.delete')}
            cancelText={t('common.cancel')}
            onConfirm={async () => {
                if (sheet.id === invoice.id) sheet.close();
                await deleteInvoice(invoice.id);
            }}
        />
    );
    return {items, overlays};
}
