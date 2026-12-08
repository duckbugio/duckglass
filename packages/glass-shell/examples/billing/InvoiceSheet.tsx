import {Button, Flex, Text} from '@duckbug/glass-ui';
import {SettingsGroup, SettingsRow} from '@duckbug/glass-ui/settings';
import {type SheetProps, useSheetHeader} from '../../src';
import {markPaid, useInvoices} from './data';

/** The record: names itself in the sheet header and pays from inside. */
export default function InvoiceSheet({id, close}: SheetProps) {
    const invoice = useInvoices().find((item) => item.id === id);
    useSheetHeader(invoice ? {title: `Invoice ${id}`, subtitle: invoice.customer} : null);
    if (!invoice) return <Text>No invoice {id}.</Text>;
    return (
        <Flex direction="column" gap={16}>
            <SettingsGroup>
                <SettingsRow left="Customer" right={<Text>{invoice.customer}</Text>} />
                <SettingsRow left="Amount" right={<Text>${invoice.amount}</Text>} />
                <SettingsRow left="Status" right={<Text>{invoice.status}</Text>} />
            </SettingsGroup>
            <Flex gap={8}>
                {invoice.status === 'due' ? (
                    <Button onClick={() => markPaid(invoice.id)}>Mark paid</Button>
                ) : null}
                <Button tone="secondary" onClick={close}>
                    Done
                </Button>
            </Flex>
        </Flex>
    );
}
