import {describe, expect, it} from 'vitest';
import type {Invoice} from './data';
import {invoiceItems} from './useInvoiceActions';

const invoice = (status: Invoice['status']): Invoice => ({
    id: '1042',
    customer: 'Ada Lovelace',
    amount: 120,
    status,
    issuedAt: 0,
    note: '',
});
const noop = () => undefined;
const run = {
    open: noop,
    copyLink: noop,
    markPaid: noop,
    remind: noop,
    download: noop,
    remove: noop,
};
const ids = (items: ReturnType<typeof invoiceItems>) =>
    items.map((item) => (item.type === 'separator' ? '|' : item.id));

describe('invoiceItems', () => {
    it('gives the row and the sheet the same items, the row adding only Open', () => {
        const row = ids(invoiceItems(invoice('due'), 'row', run));
        const sheet = ids(invoiceItems(invoice('due'), 'sheet', run));
        expect(row.slice(2)).toEqual(sheet);
        expect(row[0]).toBe('open');
    });

    it('keeps the destructive item last, after a separator, and the only danger', () => {
        const items = invoiceItems(invoice('paid'), 'sheet', run);
        expect(items.at(-1)).toMatchObject({id: 'delete', theme: 'danger'});
        expect(items.at(-2)?.type).toBe('separator');
        expect(items.filter((item) => item.theme === 'danger')).toHaveLength(1);
        expect(items[0].type).toBeUndefined();
    });

    it('disables what cannot run now with its reason instead of hiding it', () => {
        const items = invoiceItems(invoice('draft'), 'sheet', run);
        for (const id of ['markPaid', 'remind', 'download']) {
            const item = items.find((entry) => entry.id === id);
            expect(item?.disabled, id).toBe(true);
            expect(item?.description, id).toBeTruthy();
        }
        const due = invoiceItems(invoice('due'), 'sheet', run);
        expect(due.find((item) => item.id === 'markPaid')?.disabled).toBe(false);
    });

    it('gives every item its own icon', () => {
        const icons = invoiceItems(invoice('due'), 'row', run)
            .filter((item) => item.type !== 'separator')
            .map((item) => item.icon);
        expect(new Set(icons).size).toBe(icons.length);
    });
});
