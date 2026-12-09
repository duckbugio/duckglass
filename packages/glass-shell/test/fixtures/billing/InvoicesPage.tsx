import {Text} from '@duckbugio/glass-ui';
import {FILTER_ICONS, type FilterFacet, Filters} from '@duckbugio/glass-ui/filters';
import {
    ActionsMenu,
    CreateButton,
    Page,
    PageContent,
    ScrollArea,
    SearchField,
    SettingsButton,
    Toolbar,
    useHeaderTitle,
} from '@duckbugio/glass-ui/page';
import {SettingsGroup, SettingsRow} from '@duckbugio/glass-ui/settings';
import {useState} from 'react';
import {useSheet} from '../../../src';
import {CUSTOMERS, type Invoice, createInvoice, markPaid, useDueCount, useInvoices} from './data';
import {invoiceSheet} from './sheets';

const STATUS = [
    {value: 'due', content: 'Due'},
    {value: 'paid', content: 'Paid'},
];

/** The list's facets: status and customer, kept in the page's state. */
function useInvoiceFacets() {
    const [status, setStatus] = useState<string[]>([]);
    const [customers, setCustomers] = useState<string[]>([]);
    const facets: FilterFacet[] = [
        {
            id: 'status',
            label: 'Status',
            icon: FILTER_ICONS.status,
            value: status,
            active: status.length > 0,
            options: STATUS,
            onChange: setStatus,
            onClear: () => setStatus([]),
        },
        {
            id: 'customer',
            label: 'Customer',
            icon: FILTER_ICONS.people,
            value: customers,
            active: customers.length > 0,
            options: CUSTOMERS.map((name) => ({value: name, content: name})),
            onChange: setCustomers,
            onClear: () => setCustomers([]),
            searchable: true,
        },
    ];
    const clear = () => {
        setStatus([]);
        setCustomers([]);
    };
    const matches = (invoice: Invoice) =>
        (!status.length || status.includes(invoice.status)) &&
        (!customers.length || customers.includes(invoice.customer));
    return {facets, clear, matches};
}

/**
 * A typical list page: facets, search, an actions menu, a create button and a settings gear in
 * the toolbar; rows that open their record in a query-addressed sheet; the header names the
 * page with a live subtitle. The shell places each per device.
 */
export default function InvoicesPage() {
    const invoices = useInvoices();
    const due = useDueCount();
    const sheet = useSheet(invoiceSheet);
    const [query, setQuery] = useState('');
    const filters = useInvoiceFacets();
    useHeaderTitle('Invoices', due ? `${due} due` : 'All paid');
    const shown = invoices.filter(
        (invoice) =>
            filters.matches(invoice) &&
            `${invoice.id} ${invoice.customer}`.toLowerCase().includes(query.toLowerCase()),
    );
    return (
        <Page>
            <Toolbar>
                <Filters facets={filters.facets} onClear={filters.clear} />
                <SearchField
                    value={query}
                    onValueChange={setQuery}
                    placeholder="Search invoices"
                    onClear={() => setQuery('')}
                />
                <ActionsMenu
                    label="Invoice actions"
                    items={[
                        {
                            id: 'payAll',
                            text: 'Mark all paid',
                            disabled: !due,
                            action: () =>
                                invoices
                                    .filter((invoice) => invoice.status === 'due')
                                    .forEach((invoice) => markPaid(invoice.id)),
                        },
                    ]}
                />
                <SettingsButton label="Invoice settings" href="/invoices/settings" />
                <CreateButton label="New invoice" onClick={() => sheet.open(createInvoice().id)} />
            </Toolbar>
            <ScrollArea>
                <PageContent>
                    {shown.length ? (
                        <SettingsGroup>
                            {shown.map((invoice) => (
                                <SettingsRow
                                    key={invoice.id}
                                    {...sheet.link(invoice.id)}
                                    active={sheet.id === invoice.id}
                                    left={`#${invoice.id} · ${invoice.customer}`}
                                    right={
                                        <Text color="secondary">
                                            ${invoice.amount}
                                            {invoice.status === 'due' ? ' · due' : ''}
                                        </Text>
                                    }
                                />
                            ))}
                        </SettingsGroup>
                    ) : (
                        <Text color="secondary">No invoices match.</Text>
                    )}
                </PageContent>
            </ScrollArea>
        </Page>
    );
}
