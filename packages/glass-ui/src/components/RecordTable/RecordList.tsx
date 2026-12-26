import {type ReactNode, useId} from 'react';
import {Flex, Skeleton, type TableColumnConfig} from '../../core';
import type {LinkProps} from '../../navigation/NavigationContext';
import {RecordTableSkeleton} from './RecordTableSkeleton';
import TableSelection from './TableSelection';

export function RecordList<T extends {id: string}>({
    items,
    renderItem,
    rowLink,
    activeId,
    onOpen,
    canOpen,
    footer,
    title,
    aside,
}: {
    items: T[];
    renderItem: (item: T) => ReactNode;
    /**
     * Each row is a real link to its record: `rowLink={(item) => sheet.link(item.id)}`. A plain
     * click opens it in place, a modified click opens a new tab. Prefer it to `onOpen`.
     */
    rowLink?: (item: T) => LinkProps;
    /** The record whose sheet is open (`sheet.id`): its row shows it. */
    activeId?: string | null;
    /** A click handler for rows that open no address. */
    onOpen?: (item: T) => void;
    /** A record that opens nothing stays a plain row; every record opens by default. */
    canOpen?: (item: T) => boolean;
    /** Below the rows: `InfiniteListFooter` for a list that loads by page. */
    footer?: ReactNode;
    /**
     * The name of a group of rows on a page ("Anna Smith", "December"): one list per group, each
     * with its title, at section-name size. A list alone on a page has none (the header names it).
     */
    title?: ReactNode;
    /** Beside the title, trailing: the group's one figure (its total, its count). */
    aside?: ReactNode;
}) {
    const titleId = useId();
    const columns: TableColumnConfig<T>[] = [{id: 'title', template: renderItem}];
    const list = (
        <TableSelection
            variant="records"
            compact
            hideHeader
            data={items}
            columns={columns}
            emptyMessage=""
            footer={footer}
            getRowDescriptor={(item) => {
                const opens = canOpen ? canOpen(item) : true;
                return {
                    id: item.id,
                    ...(canOpen ? {interactive: opens} : {}),
                    ...(rowLink && opens ? {link: rowLink(item)} : {}),
                    ...(activeId === item.id ? {active: true} : {}),
                };
            }}
            onRowClick={onOpen && canOpen ? (item) => canOpen(item) && onOpen(item) : onOpen}
        />
    );
    if (title === undefined || title === null) return list;
    return (
        <section className="dg-record-group" aria-labelledby={titleId}>
            <div className="dg-record-group__header">
                <h2 id={titleId} className="dg-record-group__title">
                    {title}
                </h2>
                {aside ? <span className="dg-record-group__aside">{aside}</span> : null}
            </div>
            {list}
        </section>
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
            <Flex className="dg-record__meta" alignItems="center" gap={2} wrap="wrap">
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
