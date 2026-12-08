import {useSyncExternalStore} from 'react';

// The example app's data: plain in-memory stores with hooks, no backend. An app keeps these on
// its server and reads them with its data layer (`providers`).
export type Invoice = {id: string; customer: string; amount: number; status: 'paid' | 'due'};

export const CUSTOMERS = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Edsger Dijkstra'];

const seed = (): Invoice[] =>
    Array.from({length: 24}, (_, index) => ({
        id: String(1040 + index),
        customer: CUSTOMERS[index % 4],
        amount: 120 + ((index * 37) % 900),
        status: index % 3 === 0 ? 'due' : 'paid',
    }));

let invoices = seed();
let signedIn = true;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
const changed = () => listeners.forEach((listener) => listener());

/** Hook: every invoice, newest first. */
export const useInvoices = (): Invoice[] => useSyncExternalStore(subscribe, () => invoices);

export const findInvoice = (id: string) => invoices.find((invoice) => invoice.id === id);

/** Marks an invoice paid; the list, the sheet and every badge reading `useDueCount` update. */
export function markPaid(id: string) {
    const invoice = findInvoice(id);
    if (!invoice || invoice.status === 'paid') return;
    invoices = invoices.map((item) => (item.id === id ? {...item, status: 'paid'} : item));
    changed();
}

/** Removes an invoice. */
export function deleteInvoice(id: string) {
    invoices = invoices.filter((invoice) => invoice.id !== id);
    changed();
}

/** Adds a due invoice at the top of the list and returns it. */
export function createInvoice(): Invoice {
    const id = String(Math.max(...invoices.map((invoice) => Number(invoice.id))) + 1);
    const invoice: Invoice = {id, customer: CUSTOMERS[0], amount: 100, status: 'due'};
    invoices = [invoice, ...invoices];
    changed();
    return invoice;
}

/** Hook: the number of invoices still due (the Invoices badge). */
export function useDueCount(): number {
    return useInvoices().filter((invoice) => invoice.status === 'due').length;
}

/** Hook of `signedOut`: the visitor is signed out. */
export const useSignedOut = (): boolean => !useSyncExternalStore(subscribe, () => signedIn);

export function signIn() {
    signedIn = true;
    changed();
}

export function signOut() {
    signedIn = false;
    changed();
}

/** Back to the seed data, signed in (tests). */
export function resetData() {
    invoices = seed();
    signedIn = true;
    changed();
}

export const SETTINGS_PAGES = {
    profile: 'Profile',
    notifications: 'Notifications',
    billing: 'Billing details',
} as const;
export type SettingsPageId = keyof typeof SETTINGS_PAGES;
export const isSettingsPage = (id: string | undefined): id is SettingsPageId =>
    Boolean(id && id in SETTINGS_PAGES);

/** The pages of the invoice settings layer (`/invoices/settings/:page`). */
export const INVOICE_SETTINGS = {numbering: 'Numbering', reminders: 'Reminders'} as const;
export type InvoiceSettingsId = keyof typeof INVOICE_SETTINGS;
export const isInvoiceSettings = (id: string | undefined): id is InvoiceSettingsId =>
    Boolean(id && id in INVOICE_SETTINGS);
