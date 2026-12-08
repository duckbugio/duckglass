import {t} from '@duckbug/glass-intl';
import {FILTER_ICONS, type FilterFacet} from '@duckbug/glass-ui/filters';
import {useState} from 'react';
import {scenario} from '../../mock/scenario';
import {CUSTOMERS, type Invoice, type InvoiceStatus} from './data';

const STATUS_ORDER: InvoiceStatus[] = ['draft', 'due', 'overdue', 'paid'];

/**
 * The list's facets (status, customer) and search, defined once: the shell places them per
 * device (a toolbar strip on desktop, a native strip on iPhone, a rail on iPad).
 */
export function useInvoiceFacets() {
    // `?scenario=filtered` starts on a filter nothing matches.
    const filtered = scenario === 'filtered';
    const [status, setStatus] = useState<string[]>(filtered ? ['overdue'] : []);
    const [customers, setCustomers] = useState<string[]>(filtered ? [CUSTOMERS[0]] : []);
    const [query, setQuery] = useState('');
    const facets: FilterFacet[] = [
        {
            id: 'status',
            label: t('filters.status'),
            icon: FILTER_ICONS.status,
            value: status,
            active: status.length > 0,
            options: STATUS_ORDER.map((value) => ({value, content: t(`status.${value}`)})),
            onChange: setStatus,
            onClear: () => setStatus([]),
        },
        {
            id: 'customer',
            label: t('filters.customer'),
            icon: FILTER_ICONS.people,
            value: customers,
            active: customers.length > 0,
            options: CUSTOMERS.map((name) => ({value: name, content: name})),
            onChange: setCustomers,
            onClear: () => setCustomers([]),
            searchable: true,
        },
    ];
    const active = status.length > 0 || customers.length > 0 || query.trim() !== '';
    const clear = () => {
        setStatus([]);
        setCustomers([]);
        setQuery('');
    };
    const needle = query.trim().toLowerCase();
    const matches = (invoice: Invoice) =>
        (!status.length || status.includes(invoice.status)) &&
        (!customers.length || customers.includes(invoice.customer)) &&
        (!needle || `${invoice.id} ${invoice.customer}`.toLowerCase().includes(needle));
    return {facets, query, setQuery, active, clear, matches};
}
