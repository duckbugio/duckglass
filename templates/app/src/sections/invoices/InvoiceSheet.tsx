import {t} from '@duckbug/glass-intl';
import {humanDateTime} from '@duckbug/glass-intl/date';
import {type SheetProps, useSheetGuard, useSheetHeader} from '@duckbug/glass-shell';
import {
    Button,
    DataFetchError,
    Dialog,
    EmptyState,
    SheetFact,
    SheetFooter,
    SheetSection,
    TextArea,
} from '@duckbug/glass-ui';
import {ActionsMenu, ScrollArea} from '@duckbug/glass-ui/page';
import {type ReactNode, useMemo, useState} from 'react';
import {type Invoice, markPaid, reloadInvoices, updateInvoice, useInvoiceList} from './data';
import {formatAmount} from './format';
import {useInvoiceActions} from './useInvoiceActions';

/**
 * The record: it names itself in the sheet header with the entity's menu there (the same
 * builder as the row), shows its facts in a sheet group, keeps an editable note guarded against
 * losing changes, and takes its next step from the footer.
 */
function InvoiceRecord({invoice}: {invoice: Invoice}) {
    const {items, overlays} = useInvoiceActions(invoice, 'sheet');
    const [note, setNote] = useState(invoice.note);
    const dirty = note !== invoice.note;
    // A swipe, Close or Escape asks before throwing the note away.
    useSheetGuard(dirty);
    // One element per record: a new one on every render would re-register the header forever.
    const actions = useMemo(
        () => <ActionsMenu mobileHeader={false} label={t('invoice.actions')} items={items} />,
        [items],
    );
    useSheetHeader({
        title: t('invoice.title', {id: invoice.id}),
        subtitle: invoice.customer,
        actions,
    });
    const payable = invoice.status === 'due' || invoice.status === 'overdue';
    let footer: ReactNode = null;
    if (dirty)
        footer = (
            <Button tone="primary" onClick={() => updateInvoice({...invoice, note})}>
                {t('invoice.saveNote')}
            </Button>
        );
    else if (payable)
        footer = (
            <Button tone="primary" onClick={() => markPaid(invoice)}>
                {t('invoice.markPaid')}
            </Button>
        );
    return (
        <>
            <ScrollArea>
                <SheetSection title={t('invoice.details')}>
                    <SheetFact label={t('invoice.customer')}>{invoice.customer}</SheetFact>
                    <SheetFact label={t('invoice.amount')}>
                        {formatAmount(invoice.amount)}
                    </SheetFact>
                    <SheetFact label={t('invoice.status')}>
                        {t(`status.${invoice.status}`)}
                    </SheetFact>
                    <SheetFact label={t('invoice.issued')}>
                        {humanDateTime(invoice.issuedAt)}
                    </SheetFact>
                </SheetSection>
                <SheetSection title={t('invoice.note')}>
                    <TextArea
                        value={note}
                        onUpdate={setNote}
                        placeholder={t('invoice.notePlaceholder')}
                        minRows={3}
                    />
                </SheetSection>
            </ScrollArea>
            {footer ? (
                <SheetFooter>
                    <Dialog.Footer>{footer}</Dialog.Footer>
                </SheetFooter>
            ) : null}
            {overlays}
        </>
    );
}

/** The sheet's states: the record loads with its list; a missing one says so. */
export default function InvoiceSheet({id}: SheetProps) {
    const list = useInvoiceList();
    const invoice = list.invoices.find((item) => item.id === id);
    if (invoice) return <InvoiceRecord key={invoice.id} invoice={invoice} />;
    if (list.status === 'loading') return <EmptyState loading fill title={t('invoice.loading')} />;
    if (list.status === 'failed')
        return (
            <DataFetchError
                fill
                description={t('invoices.loadFailed')}
                onRetry={() => reloadInvoices()}
            />
        );
    return <EmptyState fill title={t('invoice.missing', {id})} />;
}
