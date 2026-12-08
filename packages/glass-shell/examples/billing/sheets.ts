import {defineSheet} from '../../src';
import {findInvoice} from './data';

/** An invoice opens over its list: `/invoices?invoice=1042`. */
export const invoiceSheet = defineSheet({
    param: 'invoice',
    size: 'wide',
    load: () => import('./InvoiceSheet'),
    title: (id) => (findInvoice(id) ? `Invoice ${id}` : 'Invoice'),
});
