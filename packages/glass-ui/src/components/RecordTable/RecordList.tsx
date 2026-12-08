import type {ReactNode} from 'react';
import {Flex, Skeleton, type TableColumnConfig} from '../../core';
import {RecordTableSkeleton} from './RecordTableSkeleton';
import TableSelection from './TableSelection';

export function RecordList<T extends {id: string}>({
    items,
    renderItem,
    onOpen,
    canOpen,
}: {
    items: T[];
    renderItem: (item: T) => ReactNode;
    onOpen?: (item: T) => void;
    /** A record that opens nothing stays a plain row; every record opens by default. */
    canOpen?: (item: T) => boolean;
}) {
    const columns: TableColumnConfig<T>[] = [{id: 'title', template: renderItem}];
    return (
        <TableSelection
            variant="records"
            compact
            hideHeader
            data={items}
            columns={columns}
            emptyMessage=""
            getRowDescriptor={(item) => ({
                id: item.id,
                ...(canOpen ? {interactive: canOpen(item)} : {}),
            })}
            onRowClick={onOpen && canOpen ? (item) => canOpen(item) && onOpen(item) : onOpen}
        />
    );
}

export function RecordListSkeleton({
    trailingWidth = 72,
    trailingHeight = 23,
}: {
    trailingWidth?: number;
    trailingHeight?: number;
}) {
    return (
        <RecordTableSkeleton
            compact
            hideHeader
            columns={[{id: 'title'}]}
            messageSkeleton={
                <RecordItem
                    title={<Skeleton style={{width: '65%', height: 20}} />}
                    trailing={
                        trailingWidth > 0 ? (
                            <Skeleton style={{width: trailingWidth, height: trailingHeight}} />
                        ) : undefined
                    }
                >
                    <Skeleton style={{width: 140, maxWidth: '100%', height: 20}} />
                </RecordItem>
            }
        />
    );
}

export function RecordItem({
    title,
    trailing,
    children,
}: {
    title: ReactNode;
    trailing?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="dg-record">
            <div className="dg-record__heading">
                <div>{title}</div>
                {trailing ? <div>{trailing}</div> : null}
            </div>
            <Flex alignItems="center" gap={2} wrap="wrap">
                {children}
            </Flex>
        </div>
    );
}
