import {icons} from '@duckbugio/glass-icons';
import {t} from '@duckbugio/glass-intl';
import {useSheet} from '@duckbugio/glass-shell';
import {ConfirmDeleteModal, type MenuItem, copyToClipboard, useToaster} from '@duckbugio/glass-ui';
import {type ReactNode, createContext, useCallback, useContext, useMemo, useState} from 'react';
import {
    type Invoice,
    deleteInvoice,
    exportPdf,
    markPaid,
    reloadInvoice,
    sendReminder,
} from './data';
import {invoiceSheet} from './sheets';

type Place = 'row' | 'sheet';

/** What each item of an invoice's menu does. */
export type InvoiceRun = {
    open: () => void;
    copyLink: () => void;
    markPaid: () => void;
    remind: () => void;
    download: () => void;
    refresh: () => void;
    remove: () => void;
};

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

/**
 * The menu of one invoice, in the fixed group order: open, share, change state, export,
 * destructive. An action that cannot run now is disabled with its reason, never hidden. By place
 * only the first group differs: the row names its own action (Open), the sheet ends the group
 * with Refresh, which reloads this record only.
 */
export function invoiceItems(invoice: Invoice, place: Place, run: InvoiceRun): MenuItem[] {
    const notPayable = reasonNotPayable(invoice);
    const remindable = invoice.status === 'due' || invoice.status === 'overdue';
    const draft = invoice.status === 'draft';
    const copyLink: MenuItem = {
        id: 'copyLink',
        text: t('invoice.copyLink'),
        icon: icons.copy,
        action: run.copyLink,
    };
    return joinGroups([
        place === 'row'
            ? [{id: 'open', text: t('invoice.open'), icon: icons.open, action: run.open}, copyLink]
            : [
                  copyLink,
                  {
                      id: 'refresh',
                      text: t('invoice.refresh'),
                      icon: icons.refresh,
                      action: run.refresh,
                  },
              ],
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

const RequestDelete = createContext<(invoice: Invoice) => void>(() => undefined);

/**
 * Owns what the invoice menus share: one delete confirmation for every row and the sheet. Wrap
 * the page once and the sheet once (a sheet is its own tree).
 */
export function InvoiceActionsProvider({children}: {children: ReactNode}) {
    const sheet = useSheet(invoiceSheet);
    const [deleting, setDeleting] = useState<Invoice | null>(null);
    const [open, setOpen] = useState(false);
    const request = useCallback((invoice: Invoice) => {
        setDeleting(invoice);
        setOpen(true);
    }, []);
    return (
        <RequestDelete.Provider value={request}>
            {children}
            <ConfirmDeleteModal
                open={open}
                onOpenChange={setOpen}
                title={t('invoice.deleteTitle', {id: deleting?.id ?? ''})}
                message={t('invoice.deleteMessage')}
                confirmText={t('invoice.delete')}
                cancelText={t('common.cancel')}
                onConfirm={async () => {
                    if (!deleting) return;
                    await deleteInvoice(deleting);
                    if (sheet.id === deleting.id) sheet.close();
                }}
            />
        </RequestDelete.Provider>
    );
}

/**
 * What the menu items of one invoice do. Results the screen does not show (a reminder sent, a
 * link copied, a PDF made) end in a toast; a change that fails rolls back and says so.
 */
export function useInvoiceRun(invoice: Invoice): InvoiceRun {
    const sheet = useSheet(invoiceSheet);
    const toaster = useToaster();
    const requestDelete = useContext(RequestDelete);
    return useMemo(() => {
        const name = (kind: string) => `${kind}-${invoice.id}`;
        // A failure rolls back where it changed something and always says so.
        const report = (kind: string, done: Promise<unknown>, failure: string, success?: string) =>
            done.then(
                () => success && toaster.add({name: name(kind), title: success, theme: 'success'}),
                () => toaster.add({name: name(kind), title: failure, theme: 'danger'}),
            );
        const href = new URL(sheet.href(invoice.id), window.location.href).href;
        return {
            open: () => sheet.open(invoice.id),
            copyLink: () =>
                report(
                    'copyLink',
                    copyToClipboard(href),
                    t('invoice.failed.copyLink'),
                    t('invoice.done.copyLink'),
                ),
            markPaid: () => report('markPaid', markPaid(invoice), t('invoice.failed.markPaid')),
            remind: () =>
                report(
                    'remind',
                    sendReminder(invoice),
                    t('invoice.failed.remind'),
                    t('invoice.done.remind', {customer: invoice.customer}),
                ),
            download: () =>
                report(
                    'download',
                    exportPdf(invoice),
                    t('invoice.failed.download'),
                    t('invoice.done.download', {id: invoice.id}),
                ),
            // Its failure shows in the sheet (`useInvoice` keeps the record and says why).
            refresh: () => {
                reloadInvoice(invoice.id);
            },
            remove: () => requestDelete(invoice),
        };
    }, [invoice, sheet, toaster, requestDelete]);
}

/**
 * The invoice's one items builder: the row's "…" and long press and the sheet's "…" all call
 * it, under an `InvoiceActionsProvider`.
 */
export function useInvoiceActions(invoice: Invoice, place: Place): MenuItem[] {
    const run = useInvoiceRun(invoice);
    return useMemo(() => invoiceItems(invoice, place, run), [invoice, place, run]);
}
