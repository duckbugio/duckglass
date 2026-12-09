import {isElement} from '../../lib/dom/guards';
import {EmptyState} from '../EmptyState';
import {
    type CSSProperties,
    type MouseEvent as ReactMouseEvent,
    type ReactNode,
    useCallback,
} from 'react';
import {shouldHandleSpaLinkNavigation} from '../../navigation/shouldHandleSpaLinkNavigation';
import {usePullToRefresh} from '../PullToRefresh';
import {t} from '../../intl';
import './RecordTable.scss';
import {
    Card,
    Table as CoreTable,
    type TableColumnConfig,
    type TableDataItem,
    type TableRowDescriptor,
} from '../../core';

type TableProps<I extends TableDataItem> = {
    variant?: 'records';
    compact?: boolean;
    grouped?: boolean;
    hideHeader?: boolean;
    toolbar?: ReactNode;
    footer?: ReactNode;
    onRefresh?: () => Promise<unknown>;
    onRowClick?: (item: I, index: number, event: ReactMouseEvent<HTMLTableRowElement>) => void;
    data: I[];
    columns: TableColumnConfig<I>[];
    emptyMessage: string;
    /** Under the empty title; defaults to a hint to change the filters, search or period. */
    emptyDescription?: string;
    /** Replaces the default empty state of a `records` table. */
    empty?: ReactNode;
    selectedIds?: string[];
    onSelectionChange?: (ids: string[]) => void;
    getRowDescriptor?: (item: I, index: number) => TableRowDescriptor | undefined;
};

const handleRowClick = <I extends TableDataItem>(onRowClick: TableProps<I>['onRowClick']) =>
    onRowClick
        ? (item: I, index: number, event: ReactMouseEvent<HTMLTableRowElement>) => {
              if (!shouldHandleSpaLinkNavigation(event) || event.defaultPrevented) return;
              if (
                  isElement(event.target) &&
                  event.target.closest(
                      'a, button, input, select, textarea, label, summary, [role="button"], [role="menu"], .dg-table__selection',
                  )
              )
                  return;
              if (window.getSelection()?.toString()) return;
              onRowClick(item, index, event);
          }
        : undefined;

function useTableRowDescriptor<I extends TableDataItem>(
    getRowDescriptor: TableProps<I>['getRowDescriptor'],
    count: number,
    ungroupedRecords: boolean,
) {
    return useCallback(
        (item: I, index: number) => {
            const descriptor = getRowDescriptor?.(item, index);
            if (!ungroupedRecords) return descriptor;
            const first = index === 0;
            const last = index === count - 1;
            if (!first && !last) return descriptor;
            const classNames = [...(descriptor?.classNames ?? [])];
            if (first) classNames.push('dg-record-table__group-start');
            if (last) classNames.push('dg-record-table__group-end');
            return {...descriptor, classNames};
        },
        [count, getRowDescriptor, ungroupedRecords],
    );
}

const recordsClassName = (compact?: boolean, grouped?: boolean) =>
    [
        'dg-record-table',
        compact && 'dg-record-table--compact',
        grouped && 'dg-record-table--grouped',
    ]
        .filter(Boolean)
        .join(' ');

const PLAIN_CARD_STYLE: CSSProperties = {
    marginBottom: 16,
    borderRadius: 16,
    overflow: 'hidden',
    boxShadow: '0 8px 24px rgba(15, 22, 36, 0.06), 0 2px 8px rgba(15, 22, 36, 0.04)',
};

const TableSelection = <I extends TableDataItem>({
    variant,
    compact,
    grouped,
    hideHeader,
    toolbar,
    footer,
    onRefresh,
    onRowClick,
    selectedIds,
    onSelectionChange,
    data,
    columns,
    emptyMessage,
    emptyDescription,
    empty: emptySlot,
    getRowDescriptor,
}: TableProps<I>) => {
    const empty = variant === 'records' && data.length === 0;
    const pull = usePullToRefresh(onRefresh);
    const describeRow = useTableRowDescriptor(
        getRowDescriptor,
        data.length,
        variant === 'records' && !grouped,
    );
    return (
        <Card
            {...pull.gestureProps}
            aria-busy={pull.refreshing || undefined}
            className={variant === 'records' ? recordsClassName(compact, grouped) : undefined}
            view="raised"
            padding="none"
            style={variant === 'records' ? undefined : PLAIN_CARD_STYLE}
        >
            {toolbar}
            {pull.indicator}
            {empty ? (
                <>
                    {emptySlot ?? (
                        <EmptyState
                            fill
                            title={emptyMessage}
                            description={emptyDescription ?? t('list.emptyHint')}
                            className="dg-record-table__empty-state"
                        />
                    )}
                    {footer}
                </>
            ) : (
                <CoreTable
                    virtualize={variant === 'records'}
                    hideHeader={hideHeader === true || data.length === 0}
                    onRowClick={handleRowClick(onRowClick)}
                    footer={footer}
                    selectedIds={selectedIds}
                    onSelectionChange={onSelectionChange}
                    data={data}
                    columns={columns}
                    emptyMessage={emptyMessage}
                    verticalAlign="middle"
                    wordWrap
                    width={'max'}
                    getRowDescriptor={describeRow}
                />
            )}
        </Card>
    );
};

export default TableSelection;
