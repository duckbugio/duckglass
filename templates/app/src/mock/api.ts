import {scenario} from './scenario';

// The app's only backend: fake data with a delay. A real app replaces this module with its API
// client and keeps the section hooks in `data.ts`: screens never read this file directly.

export type InvoiceStatus = 'draft' | 'due' | 'overdue' | 'paid';
export type Invoice = {
    id: string;
    customer: string;
    /** In whole units of `currency`. */
    amount: number;
    currency: string;
    status: InvoiceStatus;
    /** When it was issued, epoch milliseconds. */
    issuedAt: number;
    note: string;
    /** Issued again every month (a subscription), or once. */
    recurring: boolean;
};
export type InvoiceEvent = {id: string; kind: 'created' | 'sent' | 'reminded' | 'paid'; at: number};

/** The page's views: one-off invoices, or the ones issued every month. */
export type InvoiceView = 'one-off' | 'recurring';
/** What the list asks for: the view, the facets and search, and the page after `cursor`. */
export type InvoiceQuery = {
    view: InvoiceView;
    status: string[];
    customers: string[];
    search: string;
};
export type InvoicePage = {invoices: Invoice[]; next: string | null};
export type InvoiceSummary = {total: number; due: number};

/** Why a request failed, as the screen tells it apart. */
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
const PAGE_SIZE = 20;
const DELAY_MS = 350;

const seed = (): Invoice[] =>
    Array.from({length: 28}, (_, index) => ({
        id: String(1067 - index),
        customer: scenario === 'long' && index % 3 === 0 ? LONG_CUSTOMER : CUSTOMERS[index % 4],
        amount: 120 + ((index * 137) % 2900),
        currency: 'USD',
        // Ada is never overdue: `?scenario=filtered` asks for that and finds nothing.
        status: STATUSES[index % 6],
        issuedAt: Date.now() - index * 26 * HOUR - 40 * 60_000,
        note: '',
        recurring: index % 3 === 1,
    }));

let invoices = scenario === 'empty' ? [] : seed();
let failNextLoad = scenario === 'error';
/** `?scenario=save-error`: the first call of each mutation fails, the retry succeeds. */
const failedOnce = new Set<string>();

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

/** A mutation: fails once under `?scenario=save-error`, then runs `change`. */
const mutate = <T>(kind: string, change: () => T): Promise<T> =>
    later(() => {
        if (scenario === 'save-error' && !failedOnce.has(kind)) {
            failedOnce.add(kind);
            throw new ApiError('failed');
        }
        return change();
    });

const matches = ({view, status, customers, search}: InvoiceQuery) => {
    const needle = search.trim().toLowerCase();
    return (invoice: Invoice) =>
        invoice.recurring === (view === 'recurring') &&
        (!status.length || status.includes(invoice.status)) &&
        (!customers.length || customers.includes(invoice.customer)) &&
        (!needle || `${invoice.id} ${invoice.customer}`.toLowerCase().includes(needle));
};

/** One page of the invoices the query matches, newest first. */
export function fetchInvoices(query: InvoiceQuery, cursor?: string): Promise<InvoicePage> {
    if (scenario === 'loading') return new Promise(() => undefined);
    return later(() => {
        if (scenario === 'no-access') throw new ApiError('no-access');
        if (scenario === 'locked') throw new ApiError('locked');
        if (failNextLoad) {
            // The first load fails; Retry succeeds.
            failNextLoad = false;
            throw new ApiError('failed');
        }
        const found = invoices.filter(matches(query));
        const start = cursor ? found.findIndex((invoice) => invoice.id === cursor) + 1 : 0;
        const page = found.slice(start, start + PAGE_SIZE);
        const more = start + PAGE_SIZE < found.length;
        return {invoices: page, next: more ? (page.at(-1)?.id ?? null) : null};
    });
}

export function fetchInvoice(id: string): Promise<Invoice | null> {
    return later(() => invoices.find((invoice) => invoice.id === id) ?? null);
}

/** How many invoices there are and how many wait for payment (the badge, the plan). */
export function fetchSummary(): Promise<InvoiceSummary> {
    return later(() => ({
        total: invoices.length,
        due: invoices.filter(({status}) => status === 'due' || status === 'overdue').length,
    }));
}

export function fetchHistory(id: string): Promise<InvoiceEvent[]> {
    return later(() => {
        const invoice = invoices.find((item) => item.id === id);
        if (!invoice) return [];
        const created: InvoiceEvent = {id: `${id}-created`, kind: 'created', at: invoice.issuedAt};
        if (invoice.status === 'draft') return [created];
        const sent: InvoiceEvent = {id: `${id}-sent`, kind: 'sent', at: invoice.issuedAt + 60_000};
        const last: InvoiceEvent =
            invoice.status === 'paid'
                ? {id: `${id}-paid`, kind: 'paid', at: invoice.issuedAt + 30 * HOUR}
                : {id: `${id}-reminded`, kind: 'reminded', at: invoice.issuedAt + 25 * HOUR};
        // Nothing in the future: a fresh invoice has no reminder yet.
        return [last, sent, created].filter((event) => event.at <= Date.now());
    });
}

export const saveInvoice = (next: Invoice): Promise<Invoice> =>
    mutate('save', () => {
        invoices = invoices.map((invoice) => (invoice.id === next.id ? next : invoice));
        return next;
    });

export const createInvoice = (fields: Pick<Invoice, 'customer' | 'amount'>): Promise<Invoice> =>
    mutate('create', () => {
        const id = String(Math.max(1000, ...invoices.map((invoice) => Number(invoice.id))) + 1);
        const invoice: Invoice = {
            ...fields,
            id,
            currency: 'USD',
            status: 'draft',
            issuedAt: Date.now(),
            note: '',
            recurring: false,
        };
        invoices = [invoice, ...invoices];
        return invoice;
    });

export const removeInvoice = (id: string): Promise<void> =>
    mutate('remove', () => {
        invoices = invoices.filter((invoice) => invoice.id !== id);
    });

/** Marks every invoice of `ids` paid at once. */
export const payInvoices = (ids: string[]): Promise<void> =>
    mutate('pay', () => {
        invoices = invoices.map((invoice) =>
            ids.includes(invoice.id) ? {...invoice, status: 'paid'} : invoice,
        );
    });

/** The mock sends nothing; a real backend emails the customer. */
export const sendReminder = (_id: string): Promise<void> => mutate('remind', () => undefined);

/** The mock renders nothing; a real backend returns the PDF's address. */
export const exportPdf = (id: string): Promise<string> => mutate('pdf', () => `invoice-${id}.pdf`);
