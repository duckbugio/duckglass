import {defineSheet} from '../../src';
import {findInvoice} from './data';

/**
 * An invoice opens over its list: `/invoices?invoice=1042`. A short record, so a compact sheet
 * (a wide one is for content records: a log, a document, a split view).
 */
export const invoiceSheet = defineSheet({
    param: 'invoice',
    size: 'compact',
    load: () => import('./InvoiceSheet'),
    title: (id) => (findInvoice(id) ? `Invoice ${id}` : 'Invoice'),
});
