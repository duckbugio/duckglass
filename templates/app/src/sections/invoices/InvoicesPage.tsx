import {icons} from '@duckbugio/glass-icons';
import {countText, t} from '@duckbugio/glass-intl';
import {useSheet} from '@duckbugio/glass-shell';
import {
    Button,
    ConfirmDeleteModal,
    DataFetchError,
    EmptyState,
    FeatureState,
    Icon,
    InfiniteListFooter,
    RecordList,
    RecordListSkeleton,
    useLoadTimedOut,
} from '@duckbugio/glass-ui';
import {Filters} from '@duckbugio/glass-ui/filters';
import {
    ActionsMenu,
    CreateButton,
    Page,
    PageContent,
    PageTabs,
    ScrollArea,
    SearchField,
    SettingsButton,
    Toolbar,
    useHeaderTitle,
} from '@duckbugio/glass-ui/page';
import {useState} from 'react';
import {
    type Invoice,
    type InvoiceList,
    loadMoreInvoices,
    markAllPaid,
    reloadInvoices,
    useInvoiceList,
    useInvoiceSummary,
} from './data';
import {InvoiceRow} from './InvoiceRow';
import {invoiceSheet} from './sheets';
import {NewInvoiceDialog} from './NewInvoiceDialog';
import {InvoiceActionsProvider} from './useInvoiceActions';
import {useInvoiceFacets} from './useInvoiceFacets';

type Facets = ReturnType<typeof useInvoiceFacets>;

/** The rows: each a link to its record, the open one marked, the next page on scroll. */
function InvoiceRows({list}: {list: InvoiceList}) {
    const sheet = useSheet(invoiceSheet);
    return (
        <RecordList<Invoice>
            items={list.invoices}
            renderItem={(invoice) => <InvoiceRow invoice={invoice} />}
            rowLink={(invoice) => sheet.link(invoice.id)}
            activeId={sheet.id}
            footer={
                <InfiniteListFooter
                    count={list.invoices.length}
                    hasMore={list.hasMore}
                    fetching={list.loadingMore}
                    loadMoreError={list.moreFailed}
                    loadMore={loadMoreInvoices}
                />
            }
        />
    );
}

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
    const timedOut = useLoadTimedOut(list.status === 'loading');
    if (list.status === 'loading' && !timedOut) return <RecordListSkeleton leading />;
    if (list.status === 'loading' || list.status === 'failed')
        return (
            <DataFetchError
                fill
                title={t('invoices.loadFailed')}
                description={t('invoices.loadFailedHint')}
                onRetry={() => reloadInvoices()}
            />
        );
    // No icon passed: the empty state draws the section's icon from the manifest (its context).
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
    if (!list.invoices.length && facets.active)
        return (
            <EmptyState
                fill
                title={t('invoices.noMatch')}
                actions={<Button onClick={facets.clear}>{t('invoices.resetFilters')}</Button>}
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
    return <InvoiceRows list={list} />;
}

/** "Mark all paid" of the page menu: many records change at once, so it asks first. */
function usePayAll(list: InvoiceList) {
    const [open, setOpen] = useState(false);
    const due = list.invoices.filter(({status}) => status === 'due' || status === 'overdue');
    const item = {
        id: 'payAll',
        text: t('invoices.payAll'),
        icon: icons.listChecks,
        disabled: !due.length,
        description: due.length ? undefined : t('invoices.nothingDue'),
        action: () => setOpen(true),
    };
    const dialog = (
        <ConfirmDeleteModal
            open={open}
            onOpenChange={setOpen}
            confirmTone="primary"
            title={countText('invoices.payAllTitle', due.length)}
            message={t('invoices.payAllMessage')}
            confirmText={t('invoices.payAll')}
            cancelText={t('common.cancel')}
            onConfirm={() => markAllPaid(due)}
        />
    );
    return {item, dialog};
}

/**
 * A list section: facets, search, the page's menu, the settings gear and the create button in
 * the toolbar; entity rows that link to their record in a query-addressed sheet; the header
 * names the page with a live subtitle. The shell places each control per device.
 */
export default function InvoicesPage() {
    const facets = useInvoiceFacets();
    const list = useInvoiceList(facets.query);
    const summary = useInvoiceSummary();
    const payAll = usePayAll(list);
    const [creating, setCreating] = useState(false);
    const subtitle = summary.due ? countText('invoices.due', summary.due) : t('invoices.allPaid');
    // "All paid" says something only when there are invoices to be paid, and a count only beside
    // a list that loads: not above "could not be loaded", no access or the plan's lock.
    const listShown = list.status === 'ready' || list.status === 'loading';
    const counted = listShown && summary.status === 'ready' && summary.total > 0;
    useHeaderTitle(t('invoices.title'), counted ? subtitle : undefined);
    return (
        <InvoiceActionsProvider>
            <Page>
                <Toolbar>
                    <PageTabs
                        value={facets.query.view}
                        items={facets.views}
                        aria-label={t('invoices.views')}
                    />
                    <Filters facets={facets.facets} onClear={facets.clear} />
                    <SearchField
                        value={facets.query.search}
                        onValueChange={facets.setSearch}
                        placeholder={t('invoices.search')}
                        onClear={() => facets.setSearch('')}
                    />
                    <ActionsMenu label={t('invoices.actions')} items={[payAll.item]} />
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
                {payAll.dialog}
            </Page>
        </InvoiceActionsProvider>
    );
}
