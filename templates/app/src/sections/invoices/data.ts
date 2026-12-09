import {useCallback, useEffect, useState, useSyncExternalStore} from 'react';
import * as api from '../../mock/api';
import {ApiError, type ApiFailure, type Invoice, type InvoiceQuery} from '../../mock/api';

export {
    CUSTOMERS,
    type Invoice,
    type InvoiceEvent,
    type InvoiceQuery,
    type InvoiceView,
    type InvoiceStatus,
} from '../../mock/api';

// The section's data layer: small stores over the API with hooks for the screens. A real app puts
// its query library here (`createGlassApp({providers})`); the screens keep these hooks.

export type LoadState = 'loading' | 'ready' | ApiFailure;

const failureOf = (error: unknown): ApiFailure =>
    error instanceof ApiError ? error.failure : 'failed';

/** A value with listeners, read with `useSyncExternalStore`. */
function store<T>(initial: T) {
    let value = initial;
    const listeners = new Set<() => void>();
    return {
        get: () => value,
        set(next: T) {
            value = next;
            listeners.forEach((listener) => listener());
        },
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
    };
}

// The list: one query at a time (the page's facets and search), loaded page by page.
export type InvoiceList = {
    status: LoadState;
    invoices: Invoice[];
    /** Another page exists: `loadMoreInvoices` fetches it. */
    hasMore: boolean;
    loadingMore: boolean;
    moreFailed: boolean;
};
type ListState = InvoiceList & {key: string; query: InvoiceQuery; next: string | null};

const list = store<ListState>({
    key: '',
    query: {view: 'one-off', status: [], customers: [], search: ''},
    status: 'loading',
    invoices: [],
    next: null,
    hasMore: false,
    loadingMore: false,
    moreFailed: false,
});
const keyOf = (query: InvoiceQuery) => JSON.stringify(query);

function loadList(query: InvoiceQuery): Promise<void> {
    const key = keyOf(query);
    const current = list.get();
    // A refresh of the same query keeps its rows on screen; a new query shows the skeleton.
    const keep = current.key === key && current.status === 'ready';
    list.set({
        ...current,
        key,
        query,
        status: keep ? 'ready' : 'loading',
        invoices: keep ? current.invoices : [],
        loadingMore: false,
        moreFailed: false,
    });
    return api.fetchInvoices(query).then(
        ({invoices, next}) => {
            if (list.get().key === key)
                list.set({...list.get(), status: 'ready', invoices, next, hasMore: next !== null});
        },
        (error: unknown) => {
            if (list.get().key === key) list.set({...list.get(), status: failureOf(error)});
        },
    );
}

/** Loads the next page of the list; a failure turns the footer into Retry. */
export function loadMoreInvoices(): void {
    const current = list.get();
    if (!current.next || current.loadingMore) return;
    const {key, next, query} = current;
    list.set({...current, loadingMore: true, moreFailed: false});
    api.fetchInvoices(query, next).then(
        (page) => {
            const now = list.get();
            if (now.key !== key) return;
            list.set({
                ...now,
                invoices: [...now.invoices, ...page.invoices],
                next: page.next,
                hasMore: page.next !== null,
                loadingMore: false,
            });
        },
        () => {
            if (list.get().key === key)
                list.set({...list.get(), loadingMore: false, moreFailed: true});
        },
    );
}

// The summary: the section badge, the page subtitle and the plan in the sidebar.
const summary = store<{status: LoadState; total: number; due: number}>({
    status: 'loading',
    total: 0,
    due: 0,
});
let summaryRequested = false;

function refreshSummary(): Promise<void> {
    summaryRequested = true;
    return api.fetchSummary().then(
        (next) => summary.set({status: 'ready', ...next}),
        (error: unknown) => summary.set({...summary.get(), status: failureOf(error)}),
    );
}

/** Reloads the list of the current query and the summary (pull to refresh, Retry). */
export const reloadInvoices = (): Promise<void> =>
    Promise.all([loadList(list.get().query), refreshSummary()]).then(() => undefined);

/** Hook: the invoices the query matches, page by page; a new query starts from its first page. */
export function useInvoiceList(query: InvoiceQuery): InvoiceList {
    const current = useSyncExternalStore(list.subscribe, list.get);
    const key = keyOf(query);
    useEffect(() => {
        if (list.get().key !== key) loadList(JSON.parse(key) as InvoiceQuery);
    }, [key]);
    return current.key === key ? current : {...current, status: 'loading', invoices: []};
}

/** Hook: how many invoices there are and how many wait for payment. */
export function useInvoiceSummary() {
    const current = useSyncExternalStore(summary.subscribe, summary.get);
    useEffect(() => {
        if (!summaryRequested) refreshSummary();
    }, []);
    return current;
}

/** Hook: how many invoices wait for payment (the section badge). */
export const useDueCount = (): number => useInvoiceSummary().due;

// One record, for its sheet: the list's copy while there is one, then the backend's.
export type InvoiceRecord = {status: LoadState | 'missing'; invoice: Invoice | null};
const records = store<Record<string, InvoiceRecord>>({});
const setRecord = (id: string, record: InvoiceRecord) =>
    records.set({...records.get(), [id]: record});

/** Puts a changed record into the list and the sheet at once. */
function put(next: Invoice) {
    const current = list.get();
    if (current.invoices.some((invoice) => invoice.id === next.id))
        list.set({
            ...current,
            invoices: current.invoices.map((invoice) => (invoice.id === next.id ? next : invoice)),
        });
    if (records.get()[next.id]) setRecord(next.id, {status: 'ready', invoice: next});
}

/** Reloads one record (the sheet's Refresh): the record only, not the list. */
export function reloadInvoice(id: string): Promise<void> {
    const before = records.get()[id]?.invoice ?? null;
    if (!before) setRecord(id, {status: 'loading', invoice: null});
    return api.fetchInvoice(id).then(
        (invoice) => {
            if (invoice) put(invoice);
            setRecord(id, invoice ? {status: 'ready', invoice} : {status: 'missing', invoice});
        },
        (error: unknown) => setRecord(id, {status: failureOf(error), invoice: before}),
    );
}

/** Hook: one invoice and its state, for its sheet. A cold link loads it by id. */
export function useInvoice(id: string): InvoiceRecord {
    const stored = useSyncExternalStore(records.subscribe, () => records.get()[id]);
    const listed = useSyncExternalStore(list.subscribe, () =>
        list.get().invoices.find((invoice) => invoice.id === id),
    );
    useEffect(() => {
        if (!records.get()[id]) reloadInvoice(id);
    }, [id]);
    if (stored?.invoice || stored?.status === 'missing') return stored;
    if (listed) return {status: 'ready', invoice: listed};
    return stored ?? {status: 'loading', invoice: null};
}

/** Hook: what happened to an invoice, for its History sheet. */
export function useInvoiceHistory(id: string) {
    const [state, setState] = useState<{status: LoadState; events: api.InvoiceEvent[]}>({
        status: 'loading',
        events: [],
    });
    const reload = useCallback(() => {
        setState({status: 'loading', events: []});
        api.fetchHistory(id).then(
            (events) => setState({status: 'ready', events}),
            (error: unknown) => setState({status: failureOf(error), events: []}),
        );
    }, [id]);
    useEffect(reload, [reload]);
    return {...state, reload};
}

// Changes. A change the screen can show at once is optimistic and rolls back when the request
// fails; the caller tells the person (`states.md`: a write never fails silently). A change behind
// a confirmation waits for the request, so the dialog shows its progress and its failure.

export function updateInvoice(previous: Invoice, next: Invoice): Promise<Invoice> {
    put(next);
    return api.saveInvoice(next).then(
        (saved) => {
            refreshSummary();
            return saved;
        },
        (error: unknown) => {
            put(previous);
            throw error;
        },
    );
}

export const markPaid = (invoice: Invoice) => updateInvoice(invoice, {...invoice, status: 'paid'});

/** Marks every invoice of `invoices` paid in one request (confirmed first). */
export const markAllPaid = (invoices: Invoice[]): Promise<void> =>
    api.payInvoices(invoices.map(({id}) => id)).then(() => {
        invoices.forEach((invoice) => put({...invoice, status: 'paid'}));
        return refreshSummary();
    });

/** Deletes an invoice (confirmed first). */
export const deleteInvoice = (invoice: Invoice): Promise<void> =>
    api.removeInvoice(invoice.id).then(() => {
        const current = list.get();
        list.set({...current, invoices: current.invoices.filter(({id}) => id !== invoice.id)});
        setRecord(invoice.id, {status: 'missing', invoice: null});
        return refreshSummary();
    });

/** Creates a draft; it joins the top of the list once the backend has it. */
export const createInvoice = (fields: Pick<Invoice, 'customer' | 'amount'>): Promise<Invoice> =>
    api.createInvoice(fields).then((invoice) => {
        list.set({...list.get(), invoices: [invoice, ...list.get().invoices]});
        refreshSummary();
        return invoice;
    });

export const sendReminder = (invoice: Invoice) => api.sendReminder(invoice.id);
export const exportPdf = (invoice: Invoice) => api.exportPdf(invoice.id);

/** The pages of the invoice settings layer (`/invoices/settings/:page`) and their titles. */
export const INVOICE_SETTINGS = {
    numbering: 'invoiceSettings.numbering',
    reminders: 'invoiceSettings.reminders',
} as const;
export type InvoiceSettingsId = keyof typeof INVOICE_SETTINGS;
export const isInvoiceSettings = (id: string | undefined): id is InvoiceSettingsId =>
    id !== undefined && Object.hasOwn(INVOICE_SETTINGS, id);
