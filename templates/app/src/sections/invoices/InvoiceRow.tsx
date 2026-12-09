import {t} from '@duckbugio/glass-intl';
import {humanDateTime} from '@duckbugio/glass-intl/date';
import {Flex, RecordItem, RowActionsMenu, Text} from '@duckbugio/glass-ui';
import type {Invoice} from './data';
import {formatAmount} from './format';
import {InvoiceStatusMark} from './invoiceStatus';
import {useInvoiceActions} from './useInvoiceActions';

/**
 * One invoice in any list: the state as the leading mark, the customer as the title, the amount
 * as the one short token beside it, the number and the moment (last) as the meta line, and the
 * entity's menu ("…" with a pointer, long press on touch). The list makes the whole row a link
 * to the record (`RecordList rowLink`).
 */
export function InvoiceRow({invoice}: {invoice: Invoice}) {
    const items = useInvoiceActions(invoice, 'row');
    const issued = new Date(invoice.issuedAt);
    return (
        <RecordItem
            leading={<InvoiceStatusMark status={invoice.status} />}
            title={
                <Text variant="subheader-2" ellipsis>
                    {invoice.customer}
                </Text>
            }
            trailing={
                <Flex alignItems="center" gap={2}>
                    <Text color="secondary">{formatAmount(invoice.amount, invoice.currency)}</Text>
                    <RowActionsMenu items={items} label={t('invoice.actions')} />
                </Flex>
            }
        >
            <Text variant="body-2" color="secondary">
                {t('invoice.number', {id: invoice.id})} ·{' '}
                <time dateTime={issued.toISOString()}>
                    {humanDateTime(issued, {compact: true})}
                </time>
            </Text>
        </RecordItem>
    );
}
