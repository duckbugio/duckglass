import {useEffect, useSyncExternalStore} from 'react';
import {
    ApiError,
    type ApiFailure,
    type Invoice,
    fetchInvoices,
    nextInvoiceId,
    removeInvoice,
    saveInvoice,
} from '../../mock/api';

export {CUSTOMERS, type Invoice, type InvoiceStatus} from '../../mock/api';

// The section's data layer: one store over the API with hooks for the screens. A real app puts
// its query library here (`createGlassApp({providers})`); the screens keep these hooks.

export type InvoiceList =
    | {status: 'loading'; invoices: Invoice[]}
    | {status: 'ready'; invoices: Invoice[]}
    | {status: ApiFailure; invoices: Invoice[]};

let list: InvoiceList = {status: 'loading', invoices: []};
let requested = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
const set = (next: InvoiceList) => {
    list = next;
    listeners.forEach((listener) => listener());
};

/** Loads the list; a reload keeps what is on screen until it arrives. */
export function reloadInvoices(): Promise<void> {
    requested = true;
    if (list.status !== 'ready') set({status: 'loading', invoices: list.invoices});
    return fetchInvoices().then(
        (invoices) => set({status: 'ready', invoices}),
        (error: unknown) =>
            set({
                status: error instanceof ApiError ? error.failure : 'failed',
                invoices: list.invoices,
            }),
    );
}

/** Hook: the list and its state; the first reader loads it. */
export function useInvoiceList(): InvoiceList {
    const current = useSyncExternalStore(subscribe, () => list);
    useEffect(() => {
        if (!requested) reloadInvoices();
    }, []);
    return current;
}

export const useInvoice = (id: string): Invoice | undefined =>
    useInvoiceList().invoices.find((invoice) => invoice.id === id);

/** Hook: how many invoices wait for payment (the section badge and the page subtitle). */
export const useDueCount = (): number =>
    useInvoiceList().invoices.filter(
        (invoice) => invoice.status === 'due' || invoice.status === 'overdue',
    ).length;

const replace = (next: Invoice) =>
    set({
        ...list,
        invoices: list.invoices.map((invoice) => (invoice.id === next.id ? next : invoice)),
    });

// Changes are optimistic: the list, the sheet and the badge follow at once.
export function updateInvoice(next: Invoice): Promise<Invoice> {
    replace(next);
    return saveInvoice(next);
}

export function markPaid(invoice: Invoice) {
    return updateInvoice({...invoice, status: 'paid'});
}

export function deleteInvoice(id: string): Promise<void> {
    set({...list, invoices: list.invoices.filter((invoice) => invoice.id !== id)});
    return removeInvoice(id);
}

export function createInvoice(fields: Pick<Invoice, 'customer' | 'amount'>): Promise<Invoice> {
    const invoice: Invoice = {
        ...fields,
        id: nextInvoiceId(),
        status: 'draft',
        issuedAt: Date.now(),
        note: '',
    };
    set({...list, invoices: [invoice, ...list.invoices]});
    return saveInvoice(invoice);
}

/** The pages of the invoice settings layer (`/invoices/settings/:page`). */
export const INVOICE_SETTINGS = ['numbering', 'reminders'] as const;
export type InvoiceSettingsId = (typeof INVOICE_SETTINGS)[number];
export const isInvoiceSettings = (id: string | undefined): id is InvoiceSettingsId =>
    INVOICE_SETTINGS.includes(id as InvoiceSettingsId);
