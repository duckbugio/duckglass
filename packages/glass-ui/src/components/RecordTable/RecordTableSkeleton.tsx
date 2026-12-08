import {Skeleton, type TableColumnConfig, type TableDataItem} from '../../core';
import TableSelection from './TableSelection';
import {t} from '../../intl';
import type {ReactNode} from 'react';

const GroupMessageSkeleton = ({compact}: {compact: boolean}) => (
    <>
        <div
            className="dg-record-table__message"
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--dg-record-message-gap, 4px)',
                minWidth: 0,
            }}
        >
            <Skeleton style={{width: '75%', height: 20}} />
            <Skeleton style={{width: '60%', height: 18}} />
            <Skeleton style={{width: '55%', height: 18}} />
        </div>
        {compact && (
            <div className="dg-record-table__row-footer">
                <Skeleton style={{width: 48, height: 18}} />
                <Skeleton style={{width: 88, height: 20, borderRadius: 999}} />
            </div>
        )}
    </>
);

export function RecordTableSkeleton<T extends TableDataItem>({
    columns,
    compact,
    selection = false,
    hideHeader = false,
    messageSkeleton,
}: {
    columns: TableColumnConfig<T>[];
    compact: boolean;
    selection?: boolean;
    hideHeader?: boolean;
    messageSkeleton?: ReactNode;
}) {
    const renderCell = (id: string) => {
        if (['title', 'message'].includes(id))
            return messageSkeleton ?? <GroupMessageSkeleton compact={compact} />;
        if (id === 'quickActions')
            return <Skeleton style={{width: 40, height: 40, borderRadius: 16}} />;
        return <Skeleton style={{width: 60, height: 20}} />;
    };
    return (
        <div aria-busy="true" role="status" aria-label={t('common.loading')}>
            <TableSelection
                variant="records"
                compact={compact}
                hideHeader={hideHeader}
                data={Array.from({length: 8}, (_, id) => ({id}))}
                columns={[
                    ...(selection
                        ? [
                              {
                                  id: 'selection',
                                  className: 'dg-table__selection',
                                  align: 'center' as const,
                                  name: <Skeleton style={{width: 18, height: 18}} />,
                                  width: 44,
                                  template: () => <Skeleton style={{width: 18, height: 18}} />,
                              },
                          ]
                        : []),
                    ...columns.map((column) => ({
                        ...column,
                        template: () => renderCell(column.id),
                    })),
                ]}
                emptyMessage=""
            />
        </div>
    );
}
