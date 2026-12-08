import {t} from '@duckbug/glass-intl';
import {humanDateTime} from '@duckbug/glass-intl/date';
import {Flex, RecordItem, RowActionsMenu, Text} from '@duckbug/glass-ui';
import type {Invoice} from './data';
import {formatAmount} from './format';
import {InvoiceStatusMark} from './invoiceStatus';
import {useInvoiceActions} from './useInvoiceActions';

/**
 * One invoice in any list: the state as the leading mark, the customer as the title, the amount
 * as the one short token beside it, the number and the moment (last) as the meta line, and the
 * entity's menu ("…" with a pointer, long press on touch). The whole row opens the record.
 */
export function InvoiceRow({invoice}: {invoice: Invoice}) {
    const {items, overlays} = useInvoiceActions(invoice, 'row');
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
                    <Text color="secondary">{formatAmount(invoice.amount)}</Text>
                    <RowActionsMenu items={items} label={t('invoice.actions')} />
                    {overlays}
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
