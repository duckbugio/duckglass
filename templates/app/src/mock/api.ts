import {scenario} from './scenario';

// The app's only data: a fake backend with a delay. A real app replaces this module with its
// API client; screens read it through their section's `data.ts`, never directly.

export type InvoiceStatus = 'draft' | 'due' | 'overdue' | 'paid';
export type Invoice = {
    id: string;
    customer: string;
    /** In whole currency units. */
    amount: number;
    status: InvoiceStatus;
    /** When it was issued, epoch milliseconds. */
    issuedAt: number;
    note: string;
};

/** Why a list could not be loaded, as the screen tells it apart. */
export type ApiFailure = 'failed' | 'no-access' | 'locked';
export class ApiError extends Error {
    readonly failure: ApiFailure;
    constructor(failure: ApiFailure) {
        super(failure);
        this.failure = failure;
    }
}

export const CUSTOMERS = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Edsger Dijkstra'];
const LONG_CUSTOMER =
    'The International Society of Very Long Organisation Names and Their Subsidiaries Ltd';
const STATUSES: InvoiceStatus[] = ['due', 'paid', 'paid', 'overdue', 'paid', 'draft'];
const HOUR = 3_600_000;

const seed = (): Invoice[] =>
    Array.from({length: 24}, (_, index) => ({
        id: String(1063 - index),
        customer: scenario === 'long' && index % 3 === 0 ? LONG_CUSTOMER : CUSTOMERS[index % 4],
        amount: 120 + ((index * 137) % 2900),
        // Ada is never overdue: `?scenario=filtered` asks for that and finds nothing.
        status: STATUSES[index % 6],
        issuedAt: Date.now() - index * 26 * HOUR - 40 * 60_000,
        note: '',
    }));

let invoices = seed();
let failNext = scenario === 'error';
const DELAY_MS = 350;

const later = <T>(value: () => T): Promise<T> =>
    new Promise((resolve, reject) => {
        window.setTimeout(() => {
            try {
                resolve(value());
            } catch (error) {
                reject(error);
            }
        }, DELAY_MS);
    });

/** Every invoice, newest first. */
export function fetchInvoices(): Promise<Invoice[]> {
    if (scenario === 'loading') return new Promise(() => undefined);
    return later(() => {
        if (scenario === 'no-access') throw new ApiError('no-access');
        if (scenario === 'locked') throw new ApiError('locked');
        if (failNext) {
            // The first load fails; Retry succeeds.
            failNext = false;
            throw new ApiError('failed');
        }
        return scenario === 'empty' ? [] : invoices;
    });
}

export function saveInvoice(next: Invoice): Promise<Invoice> {
    invoices = invoices.some((invoice) => invoice.id === next.id)
        ? invoices.map((invoice) => (invoice.id === next.id ? next : invoice))
        : [next, ...invoices];
    return later(() => next);
}

export function removeInvoice(id: string): Promise<void> {
    invoices = invoices.filter((invoice) => invoice.id !== id);
    return later(() => undefined);
}

export const nextInvoiceId = () =>
    String(Math.max(1000, ...invoices.map((invoice) => Number(invoice.id))) + 1);
