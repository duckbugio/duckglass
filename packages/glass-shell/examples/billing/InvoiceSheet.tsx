import {Button, Flex, Text} from '@duckbug/glass-ui';
import {SettingsGroup, SettingsRow} from '@duckbug/glass-ui/settings';
import type {SheetProps} from '../../src';
import {findInvoice} from './data';

export default function InvoiceSheet({id, close}: SheetProps) {
    const invoice = findInvoice(id);
    if (!invoice) return <Text>No invoice {id}.</Text>;
    return (
        <Flex direction="column" gap={16}>
            <SettingsGroup>
                <SettingsRow left="Customer" right={<Text>{invoice.customer}</Text>} />
                <SettingsRow left="Amount" right={<Text>${invoice.amount}</Text>} />
                <SettingsRow left="Status" right={<Text>{invoice.status}</Text>} />
            </SettingsGroup>
            <Button tone="secondary" onClick={close}>
                Done
            </Button>
        </Flex>
    );
}
