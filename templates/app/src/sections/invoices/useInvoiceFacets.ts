import {t} from '@duckbugio/glass-intl';
import {type SearchParamsUpdate, useSearchParamsHref} from '@duckbugio/glass-shell';
import {useNavigation} from '@duckbugio/glass-ui';
import {FILTER_ICONS, type FilterFacet} from '@duckbugio/glass-ui/filters';
import {useEffect, useMemo} from 'react';
import {useLocation} from 'react-router';
import {scenario} from '../../mock/scenario';
import {CUSTOMERS, type InvoiceQuery, type InvoiceStatus, type InvoiceView} from './data';
import {INVOICE_STATUS} from './invoiceStatus';

const STATUS_ORDER: InvoiceStatus[] = ['draft', 'due', 'overdue', 'paid'];
/** The query parameters of the list: `/invoices?tab=recurring&status=due,overdue&customer=…&q=…`. */
const PARAMS = {view: 'tab', status: 'status', customers: 'customer', search: 'q'} as const;
const VIEWS: InvoiceView[] = ['one-off', 'recurring'];
const VIEW_TITLE = {'one-off': 'invoices.oneOff', recurring: 'invoices.recurring'} as const;
const viewOf = (value: string | null): InvoiceView =>
    VIEWS.find((view) => view === value) ?? 'one-off';
const list = (value: string | null) => (value ? value.split(',').filter(Boolean) : []);
const joined = (values: string[]) => (values.length ? values.join(',') : null);

/** `?scenario=filtered` opens on a filter nothing matches, once per session. */
let seeded = scenario !== 'filtered';

/**
 * The list's facets (status, customer) and search, defined once: the shell places them per
 * device (a toolbar strip on desktop, a native strip on iPhone, a rail on iPad). They live in
 * the URL, so a filtered list is a link and Back undoes nothing the person did not navigate.
 */
export function useInvoiceFacets() {
    const {search} = useLocation();
    const href = useSearchParamsHref();
    const {navigate} = useNavigation();
    const update = (updates: SearchParamsUpdate) => navigate(href(updates), {replace: true});
    const query: InvoiceQuery = useMemo(() => {
        const params = new URLSearchParams(search);
        return {
            view: viewOf(params.get(PARAMS.view)),
            status: list(params.get(PARAMS.status)),
            customers: list(params.get(PARAMS.customers)),
            search: params.get(PARAMS.search) ?? '',
        };
    }, [search]);
    useEffect(() => {
        if (seeded) return;
        seeded = true;
        navigate(href({[PARAMS.status]: 'overdue', [PARAMS.customers]: CUSTOMERS[0]}), {
            replace: true,
        });
    }, [href, navigate]);
    const facets: FilterFacet[] = [
        {
            id: 'status',
            label: t('filters.status'),
            icon: FILTER_ICONS.status,
            value: query.status,
            active: query.status.length > 0,
            options: STATUS_ORDER.map((value) => ({
                value,
                content: t(INVOICE_STATUS[value].label),
            })),
            onChange: (next) => update({[PARAMS.status]: joined(next)}),
            onClear: () => update({[PARAMS.status]: null}),
        },
        {
            id: 'customer',
            label: t('filters.customer'),
            icon: FILTER_ICONS.people,
            value: query.customers,
            active: query.customers.length > 0,
            options: CUSTOMERS.map((name) => ({value: name, content: name})),
            onChange: (next) => update({[PARAMS.customers]: joined(next)}),
            onClear: () => update({[PARAMS.customers]: null}),
            searchable: true,
        },
    ];
    // The page's views: each a link that keeps the filters (`PageTabs` replaces the entry).
    const views = VIEWS.map((view) => ({
        id: view,
        title: t(VIEW_TITLE[view]),
        href: href({[PARAMS.view]: view === 'one-off' ? null : view}),
    }));
    return {
        facets,
        views,
        query,
        setSearch: (next: string) => update({[PARAMS.search]: next || null}),
        active: query.status.length > 0 || query.customers.length > 0 || query.search.trim() !== '',
        clear: () =>
            update({[PARAMS.status]: null, [PARAMS.customers]: null, [PARAMS.search]: null}),
    };
}
