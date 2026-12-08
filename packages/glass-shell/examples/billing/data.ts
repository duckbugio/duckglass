import {useSyncExternalStore} from 'react';

// Sample records of the example app: plain data, no backend.
export type Invoice = {id: string; customer: string; amount: number; status: 'paid' | 'due'};

export const INVOICES: Invoice[] = Array.from({length: 24}, (_, index) => ({
    id: String(1040 + index),
    customer: ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Edsger Dijkstra'][index % 4],
    amount: 120 + ((index * 37) % 900),
    status: index % 3 === 0 ? 'due' : 'paid',
}));

export const findInvoice = (id: string) => INVOICES.find((invoice) => invoice.id === id);

export const SETTINGS_PAGES = {
    profile: 'Profile',
    notifications: 'Notifications',
    billing: 'Billing details',
} as const;
export type SettingsPageId = keyof typeof SETTINGS_PAGES;
export const isSettingsPage = (id: string | undefined): id is SettingsPageId =>
    Boolean(id && id in SETTINGS_PAGES);

// A tiny store of paid invoices, so the section badge is a real hook that follows changes.
const paid = new Set<string>();
const listeners = new Set<() => void>();
let paidRevision = 0;
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

/** Marks an invoice paid; every badge reading `useDueCount` updates. */
export function markPaid(id: string) {
    if (paid.has(id)) return;
    paid.add(id);
    paidRevision += 1;
    listeners.forEach((listener) => listener());
}

/** Hook: the number of invoices still due. */
export function useDueCount(): number {
    useSyncExternalStore(subscribe, () => paidRevision);
    return INVOICES.filter((invoice) => invoice.status === 'due' && !paid.has(invoice.id)).length;
}

/** Forgets every payment (tests). */
export function resetPaid() {
    paid.clear();
    paidRevision += 1;
    listeners.forEach((listener) => listener());
}
