import {t} from '@duckbugio/glass-intl';
import {defineSheet} from '@duckbugio/glass-shell';

/**
 * An invoice opens over its list: `/invoices?invoice=1042`. A short record, so a compact sheet
 * (a wide one is for content: a log, a document, a split view). It scrolls its groups itself, so
 * its footer action stays over them.
 */
export const invoiceSheet = defineSheet({
    param: 'invoice',
    size: 'compact',
    scroll: 'own',
    load: () => import('./InvoiceSheet'),
    title: (id) => t('invoice.title', {id}),
});

/** An invoice's history, a sheet over its sheet: `/invoices?invoice=1042&history=1042`. */
export const historySheet = defineSheet({
    param: 'history',
    size: 'compact',
    load: () => import('./HistorySheet'),
    title: () => t('history.title'),
});
