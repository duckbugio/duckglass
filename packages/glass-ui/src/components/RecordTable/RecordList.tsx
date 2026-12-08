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
    leading = false,
}: {
    trailingWidth?: number;
    trailingHeight?: number;
    /** The rows lead with a mark (`RecordItem leading`): the skeleton keeps its box. */
    leading?: boolean;
}) {
    return (
        <RecordTableSkeleton
            compact
            hideHeader
            columns={[{id: 'title'}]}
            messageSkeleton={
                <RecordItem
                    leading={
                        leading ? (
                            <Skeleton style={{width: 20, height: 20, borderRadius: 10}} />
                        ) : undefined
                    }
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

/**
 * One record of a `RecordList`: an optional leading mark (the state icon in its tone, or the
 * avatar of the person in charge) in a fixed box, the title with its one short token or menu as
 * `trailing`, and the meta line as children.
 */
export function RecordItem({
    leading,
    title,
    trailing,
    children,
}: {
    /** The row's leading mark; every row of a list carries one, so the titles stay aligned. */
    leading?: ReactNode;
    title: ReactNode;
    trailing?: ReactNode;
    children: ReactNode;
}) {
    const body = (
        <>
            <div className="dg-record__heading">
                <div>{title}</div>
                {trailing ? <div>{trailing}</div> : null}
            </div>
            <Flex alignItems="center" gap={2} wrap="wrap">
                {children}
            </Flex>
        </>
    );
    if (leading === undefined) return <div className="dg-record">{body}</div>;
    return (
        <div className="dg-record dg-record--leading">
            <div className="dg-record__leading">{leading}</div>
            <div className="dg-record__main">{body}</div>
        </div>
    );
}
