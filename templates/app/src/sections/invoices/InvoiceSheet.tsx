import {t} from '@duckbugio/glass-intl';
import {humanDateTime} from '@duckbugio/glass-intl/date';
import {type SheetProps, useSheet, useSheetGuard, useSheetHeader} from '@duckbugio/glass-shell';
import {
    Alert,
    Button,
    DataFetchError,
    Dialog,
    EmptyState,
    SheetFact,
    SheetFooter,
    SheetSection,
    TextArea,
} from '@duckbugio/glass-ui';
import {ActionsMenu, ScrollArea} from '@duckbugio/glass-ui/page';
import {SettingsGroup, SettingsRow} from '@duckbugio/glass-ui/settings';
import {type ReactNode, useMemo, useState} from 'react';
import {appIcons} from '../../icons';
import {type Invoice, reloadInvoice, updateInvoice, useInvoice} from './data';
import {formatAmount} from './format';
import {InvoiceStatusLead} from './invoiceStatus';
import {historySheet} from './sheets';
import {InvoiceActionsProvider, useInvoiceActions, useInvoiceRun} from './useInvoiceActions';

/** The note, edited in place: Save and Cancel in the footer while it differs. */
function useNoteEditor(invoice: Invoice) {
    const [note, setNote] = useState(invoice.note);
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);
    const dirty = note !== invoice.note;
    // A swipe, Close or Escape asks before throwing the note away.
    useSheetGuard(dirty);
    const save = () => {
        setSaving(true);
        setFailed(false);
        updateInvoice(invoice, {...invoice, note}).then(
            () => setSaving(false),
            () => {
                setSaving(false);
                setFailed(true);
            },
        );
    };
    const cancel = () => {
        setNote(invoice.note);
        setFailed(false);
    };
    return {note, setNote, dirty, saving, failed, save, cancel};
}

/**
 * The record, top down: the state in its tone, the facts the header does not say, the action
 * rows (each opens its own sheet over this one), the editable note. The header names it with the
 * entity's menu (the row's builder plus Refresh); the footer holds the next step or Save.
 */
function InvoiceRecord({invoice, stale}: {invoice: Invoice; stale: boolean}) {
    const items = useInvoiceActions(invoice, 'sheet');
    const run = useInvoiceRun(invoice);
    const history = useSheet(historySheet);
    const editor = useNoteEditor(invoice);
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
    if (editor.dirty)
        footer = (
            <Dialog.Footer
                textButtonCancel={t('common.cancel')}
                onClickButtonCancel={editor.cancel}
                textButtonApply={t('invoice.saveNote')}
                onClickButtonApply={editor.save}
                loading={editor.saving}
            />
        );
    else if (payable)
        footer = (
            <Dialog.Footer>
                {/* The menu's Mark paid item, run from the one builder. */}
                <Button tone="primary" onClick={run.markPaid}>
                    {t('invoice.markPaid')}
                </Button>
            </Dialog.Footer>
        );
    return (
        <>
            <ScrollArea>
                <SheetSection>
                    <InvoiceStatusLead status={invoice.status} />
                </SheetSection>
                {stale ? <Alert theme="warning" message={t('invoice.refreshFailed')} /> : null}
                {editor.failed ? <Alert theme="danger" message={t('invoice.saveFailed')} /> : null}
                <SheetSection title={t('invoice.details')}>
                    <SheetFact label={t('invoice.amount')}>
                        {formatAmount(invoice.amount, invoice.currency)}
                    </SheetFact>
                    <SheetFact label={t('invoice.issued')}>
                        {humanDateTime(invoice.issuedAt)}
                    </SheetFact>
                </SheetSection>
                <SheetSection plain>
                    <SettingsGroup>
                        <SettingsRow
                            icon={appIcons.history}
                            left={t('history.title')}
                            {...history.link(invoice.id)}
                        />
                    </SettingsGroup>
                </SheetSection>
                <SheetSection title={t('invoice.note')}>
                    <TextArea
                        aria-label={t('invoice.note')}
                        value={editor.note}
                        onUpdate={editor.setNote}
                        placeholder={t('invoice.notePlaceholder')}
                        minRows={3}
                    />
                </SheetSection>
            </ScrollArea>
            {footer ? <SheetFooter>{footer}</SheetFooter> : null}
        </>
    );
}

/** The sheet's states: a cold link loads the record by id; a missing one says so. */
function InvoiceSheetBody({id}: {id: string}) {
    const record = useInvoice(id);
    if (record.invoice)
        return (
            <InvoiceRecord
                key={record.invoice.id}
                invoice={record.invoice}
                stale={record.status !== 'ready'}
            />
        );
    if (record.status === 'loading')
        return <EmptyState loading fill title={t('invoice.loading')} />;
    if (record.status === 'failed')
        return (
            <DataFetchError
                fill
                description={t('invoice.loadFailed')}
                onRetry={() => reloadInvoice(id)}
            />
        );
    // No icon passed: the empty state draws the section's icon (its context).
    return <EmptyState fill title={t('invoice.missing', {id})} />;
}

export default function InvoiceSheet({id}: SheetProps) {
    return (
        <InvoiceActionsProvider>
            <InvoiceSheetBody id={id} />
        </InvoiceActionsProvider>
    );
}
