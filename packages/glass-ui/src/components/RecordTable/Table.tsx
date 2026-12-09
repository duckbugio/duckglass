import type {MouseEvent as ReactMouseEvent} from 'react';
import {Card, Table as CoreTable, type TableColumnConfig, type TableDataItem} from '../../core';

import styles from './Table.module.scss';

type TableRowDescriptor = {
    id?: string;
    classNames?: string[];
    disabled?: boolean;
    interactive?: boolean;
};

type TableProps<I extends TableDataItem> = {
    data: I[];
    columns: TableColumnConfig<I>[];
    emptyMessage: string;
    onRowClick?: (item: I, index: number, event: ReactMouseEvent<HTMLTableRowElement>) => void;
    compact?: boolean;
    getRowDescriptor?: (item: I, index: number) => TableRowDescriptor | undefined;
};

const Table = <I extends TableDataItem>({
    data,
    columns,
    emptyMessage,
    onRowClick,
    compact,
    getRowDescriptor,
}: TableProps<I>) => {
    const table = (
        <CoreTable<I>
            className={compact ? styles['hide-thead'] : undefined}
            data={data}
            columns={columns}
            emptyMessage={emptyMessage}
            verticalAlign="middle"
            wordWrap
            width={'max'}
            onRowClick={onRowClick}
            getRowDescriptor={getRowDescriptor}
        />
    );

    if (compact) return table;

    return (
        <Card
            view="raised"
            padding="none"
            style={{
                marginBottom: 16,
                boxShadow: '0px 1px 5px var(--dg-color-sfx-shadow)',
            }}
        >
            {table}
        </Card>
    );
};

export default Table;
