import {Button, Dialog, SheetFact, SheetFooter, SheetSection, Text} from '@duckbugio/glass-ui';
import {ActionsMenu, ScrollArea} from '@duckbugio/glass-ui/page';
import {useMemo} from 'react';
import {type SheetProps, useSheetHeader} from '../../../src';
import {deleteInvoice, markPaid, useInvoices} from './data';

/**
 * The record: names itself in the sheet header with its menu there, shows its facts in a sheet
 * group and pays from the sheet's footer. It owns its scroll (`scroll: 'own'`), so the footer
 * floats over the content instead of scrolling away with it.
 */
export default function InvoiceSheet({id, close}: SheetProps) {
    const invoice = useInvoices().find((item) => item.id === id);
    // One element per record: a new one on every render would re-register the header forever.
    const actions = useMemo(
        () =>
            invoice ? (
                <ActionsMenu
                    mobileHeader={false}
                    label="Invoice actions"
                    items={[
                        {
                            id: 'delete',
                            text: 'Delete invoice',
                            theme: 'danger',
                            action: () => {
                                close();
                                deleteInvoice(invoice.id);
                            },
                        },
                    ]}
                />
            ) : undefined,
        [invoice, close],
    );
    useSheetHeader(invoice ? {title: `Invoice ${id}`, subtitle: invoice.customer, actions} : null);
    if (!invoice) return <Text>No invoice {id}.</Text>;
    return (
        <>
            <ScrollArea>
                <SheetSection title="Details">
                    <SheetFact label="Customer">{invoice.customer}</SheetFact>
                    <SheetFact label="Amount">${invoice.amount}</SheetFact>
                    <SheetFact label="Status">
                        {invoice.status === 'due' ? 'Due' : 'Paid'}
                    </SheetFact>
                </SheetSection>
            </ScrollArea>
            {invoice.status === 'due' ? (
                <SheetFooter>
                    <Dialog.Footer>
                        <Button tone="primary" onClick={() => markPaid(invoice.id)}>
                            Mark paid
                        </Button>
                    </Dialog.Footer>
                </SheetFooter>
            ) : null}
        </>
    );
}
