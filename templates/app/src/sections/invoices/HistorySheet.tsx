import {icons} from '@duckbugio/glass-icons';
import {t} from '@duckbugio/glass-intl';
import {humanDateTime} from '@duckbugio/glass-intl/date';
import {type SheetProps, useSheetHeader} from '@duckbugio/glass-shell';
import {
    DataFetchError,
    EmptyState,
    Icon,
    RecordItem,
    RecordList,
    RecordListSkeleton,
    Text,
} from '@duckbugio/glass-ui';
import type {GlassIcon} from '@duckbugio/glass-icons';
import {type InvoiceEvent, useInvoiceHistory} from './data';

const EVENT_ICONS: Record<InvoiceEvent['kind'], GlassIcon> = {
    created: icons.pencil,
    sent: icons.share,
    reminded: icons.flag,
    paid: icons.circleCheck,
};
const EVENT_TEXT: Record<InvoiceEvent['kind'], string> = {
    created: 'history.created',
    sent: 'history.sent',
    reminded: 'history.reminded',
    paid: 'history.paid',
};

/**
 * What happened to an invoice, newest first: a sheet over the invoice's sheet, opened from its
 * History row. Records as an edge-to-edge list, no cards.
 */
export default function HistorySheet({id}: SheetProps) {
    const history = useInvoiceHistory(id);
    useSheetHeader({title: t('history.title'), subtitle: t('invoice.title', {id})});
    if (history.status === 'loading') return <RecordListSkeleton leading />;
    if (history.status !== 'ready')
        return (
            <DataFetchError fill description={t('history.loadFailed')} onRetry={history.reload} />
        );
    if (!history.events.length) return <EmptyState fill title={t('history.empty')} />;
    return (
        <RecordList<InvoiceEvent>
            items={history.events}
            renderItem={(event) => (
                <RecordItem
                    leading={
                        <Text color="secondary">
                            <Icon data={EVENT_ICONS[event.kind]} size={18} />
                        </Text>
                    }
                    title={<Text variant="subheader-2">{t(EVENT_TEXT[event.kind])}</Text>}
                >
                    <Text variant="body-2" color="secondary">
                        <time dateTime={new Date(event.at).toISOString()}>
                            {humanDateTime(event.at)}
                        </time>
                    </Text>
                </RecordItem>
            )}
        />
    );
}
