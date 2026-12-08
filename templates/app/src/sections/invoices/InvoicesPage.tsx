import {icons} from '@duckbug/glass-icons';
import {countText, t} from '@duckbug/glass-intl';
import {useSheet} from '@duckbug/glass-shell';
import {
    Button,
    DataFetchError,
    EmptyState,
    FeatureState,
    Icon,
    RecordList,
    RecordListSkeleton,
    useLoadTimedOut,
} from '@duckbug/glass-ui';
import {Filters} from '@duckbug/glass-ui/filters';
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
} from '@duckbug/glass-ui/page';
import {useState} from 'react';
import {type Invoice, type InvoiceList, markPaid, reloadInvoices, useInvoiceList} from './data';
import {InvoiceRow} from './InvoiceRow';
import {invoiceSheet} from './sheets';
import {NewInvoiceDialog} from './NewInvoiceDialog';
import {useInvoiceFacets} from './useInvoiceFacets';

type Facets = ReturnType<typeof useInvoiceFacets>;

/**
 * The list region in each of its states: loading, failed, no access, locked feature, empty
 * collection, filtered zero, and the rows. `?scenario=` reaches each one (`src/mock`).
 */
function InvoiceListRegion({
    list,
    facets,
    onCreate,
}: {
    list: InvoiceList;
    facets: Facets;
    onCreate: () => void;
}) {
    const sheet = useSheet(invoiceSheet);
    const timedOut = useLoadTimedOut(list.status === 'loading');
    if (list.status === 'loading' && !timedOut) return <RecordListSkeleton leading />;
    if (list.status === 'loading' || list.status === 'failed')
        return (
            <DataFetchError
                fill
                description={t('invoices.loadFailed')}
                onRetry={() => reloadInvoices()}
            />
        );
    if (list.status === 'no-access')
        return (
            <EmptyState fill title={t('invoices.noAccess')} description={t('invoices.askOwner')} />
        );
    if (list.status === 'locked')
        return (
            <FeatureState
                icon={<Icon data={icons.lock} size={20} />}
                title={t('invoices.locked')}
                description={t('invoices.lockedLead')}
                action={
                    <Button tone="primary" href="/settings/billing">
                        {t('invoices.upgrade')}
                    </Button>
                }
            />
        );
    if (!list.invoices.length)
        return (
            <EmptyState
                fill
                title={t('invoices.emptyTitle')}
                description={t('invoices.emptyLead')}
                actions={
                    <Button tone="primary" onClick={onCreate}>
                        {t('invoices.create')}
                    </Button>
                }
            />
        );
    const shown = list.invoices.filter(facets.matches);
    if (!shown.length)
        return (
            <EmptyState
                fill
                title={t('invoices.noMatch')}
                actions={<Button onClick={facets.clear}>{t('invoices.resetFilters')}</Button>}
            />
        );
    return (
        <RecordList<Invoice>
            items={shown}
            renderItem={(invoice) => <InvoiceRow invoice={invoice} />}
            onOpen={(invoice) => sheet.open(invoice.id)}
        />
    );
}

/**
 * A list section: facets, search, the page's menu, the settings gear and the create button in
 * the toolbar; entity rows that open their record in a query-addressed sheet; the header names
 * the page with a live subtitle. The shell places each control per device.
 */
export default function InvoicesPage() {
    const list = useInvoiceList();
    const facets = useInvoiceFacets();
    const [creating, setCreating] = useState(false);
    const due = list.invoices.filter(
        (invoice) => invoice.status === 'due' || invoice.status === 'overdue',
    );
    const subtitle = due.length ? countText('invoices.due', due.length) : t('invoices.allPaid');
    useHeaderTitle(t('invoices.title'), list.status === 'ready' ? subtitle : undefined);
    return (
        <Page>
            <Toolbar>
                <Filters facets={facets.facets} onClear={facets.clear} />
                <SearchField
                    value={facets.query}
                    onValueChange={facets.setQuery}
                    placeholder={t('invoices.search')}
                    onClear={() => facets.setQuery('')}
                />
                <ActionsMenu
                    label={t('invoices.actions')}
                    items={[
                        {
                            id: 'payAll',
                            text: t('invoices.payAll'),
                            icon: icons.listChecks,
                            disabled: !due.length,
                            description: due.length ? undefined : t('invoices.nothingDue'),
                            action: () => due.forEach((invoice) => markPaid(invoice)),
                        },
                    ]}
                />
                <SettingsButton label={t('invoices.settings')} href="/invoices/settings" />
                <CreateButton label={t('invoices.create')} onClick={() => setCreating(true)} />
            </Toolbar>
            <ScrollArea onRefresh={reloadInvoices}>
                <PageContent>
                    <InvoiceListRegion
                        list={list}
                        facets={facets}
                        onCreate={() => setCreating(true)}
                    />
                </PageContent>
            </ScrollArea>
            <NewInvoiceDialog open={creating} onOpenChange={setCreating} />
        </Page>
    );
}
