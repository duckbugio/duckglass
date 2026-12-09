import {describe, expect, it} from 'vitest';
import type {Invoice} from './data';
import {invoiceItems} from './useInvoiceActions';

const invoice = (status: Invoice['status']): Invoice => ({
    id: '1042',
    customer: 'Ada Lovelace',
    amount: 120,
    currency: 'USD',
    status,
    issuedAt: 0,
    note: '',
    recurring: false,
});
const noop = () => undefined;
const run = {
    open: noop,
    copyLink: noop,
    markPaid: noop,
    remind: noop,
    download: noop,
    refresh: noop,
    remove: noop,
};
const ids = (items: ReturnType<typeof invoiceItems>) =>
    items.map((item) => (item.type === 'separator' ? '|' : item.id));

describe('invoiceItems', () => {
    it('gives the row and the sheet the same items after the first group', () => {
        const row = ids(invoiceItems(invoice('due'), 'row', run));
        const sheet = ids(invoiceItems(invoice('due'), 'sheet', run));
        expect(row.slice(2)).toEqual(sheet.slice(2));
    });

    it('opens from the row and refreshes from the sheet, last in the first group', () => {
        const row = ids(invoiceItems(invoice('due'), 'row', run));
        const sheet = ids(invoiceItems(invoice('due'), 'sheet', run));
        expect(row.slice(0, 3)).toEqual(['open', 'copyLink', '|']);
        expect(sheet.slice(0, 3)).toEqual(['copyLink', 'refresh', '|']);
        expect(row).not.toContain('refresh');
        expect(sheet).not.toContain('open');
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
        for (const place of ['row', 'sheet'] as const) {
            const icons = invoiceItems(invoice('due'), place, run)
                .filter((item) => item.type !== 'separator')
                .map((item) => item.icon);
            expect(new Set(icons).size).toBe(icons.length);
        }
    });

    it('runs the item it names', () => {
        const ran: string[] = [];
        const spy = {...run, refresh: () => ran.push('refresh')};
        invoiceItems(invoice('due'), 'sheet', spy)
            .find((item) => item.id === 'refresh')
            ?.action?.();
        expect(ran).toEqual(['refresh']);
    });
});
