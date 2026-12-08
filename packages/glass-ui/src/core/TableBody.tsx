import {isElement} from '../lib/dom/guards';
import {NativeGlassScrollContent} from '../native/NativeGlassScrollContent';
import {
    Fragment,
    type ReactNode,
    type Ref,
    useCallback,
    useLayoutEffect,
    useMemo,
    useState,
} from 'react';
import {defaultRangeExtractor, useVirtualizer, useWindowVirtualizer} from '@tanstack/react-virtual';

type Props = {
    count: number;
    columns: number;
    virtualize?: boolean;
    footer?: ReactNode;
    rowIds: string[];
    renderRow: (index: number, ref?: Ref<HTMLTableRowElement>) => ReactNode;
};
const estimatedHeight = 88;
const virtualThreshold = 100;
const skipScrollAdjustment = () => false;

const findScrollElement = (element: HTMLElement): HTMLElement | null => {
    // Desktop observability tables scroll their tbody while keeping the header fixed.
    let parent: HTMLElement | null = element;
    while (parent && parent !== document.body && parent !== document.documentElement) {
        if (
            /(auto|scroll)/.test(getComputedStyle(parent).overflowY) &&
            parent.scrollHeight > parent.clientHeight + 1
        )
            return parent;
        parent = parent.parentElement;
    }
    return null;
};

const useTableViewport = (body: HTMLTableSectionElement | null) => {
    const [layout, setLayout] = useState<{scroll: HTMLElement | null; margin: number}>();
    useLayoutEffect(() => {
        if (!body) return undefined;
        const update = () => {
            const scroll = findScrollElement(body);
            const margin =
                scroll === body
                    ? 0
                    : body.getBoundingClientRect().top -
                      (scroll?.getBoundingClientRect().top ?? 0) +
                      (scroll?.scrollTop ?? window.scrollY);
            setLayout((previous) =>
                previous?.scroll === scroll && previous.margin === margin
                    ? previous
                    : {scroll, margin},
            );
        };
        update();
        const observer = new ResizeObserver(update);
        observer.observe(body);
        window.addEventListener('resize', update);
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', update);
        };
    }, [body]);
    return layout;
};

const Spacer = ({height, columns}: {height: number; columns: number}) =>
    height > 0 ? (
        <tr aria-hidden="true" className="dg-table__spacer">
            <td
                colSpan={columns}
                style={{height, padding: 0, border: 0, background: 'transparent'}}
            />
        </tr>
    ) : null;

const getRowHeight = (row: HTMLTableRowElement, gap: number) => {
    const height = row.getBoundingClientRect().height;
    return (height > 0 ? height : row.offsetHeight) + gap;
};

const useRowMeasurements = (body: HTMLTableSectionElement | null, virtual: boolean) =>
    useMemo(() => {
        const table = body?.closest('table');
        const parsedGap = table
            ? Number.parseFloat(getComputedStyle(table).borderSpacing.split(' ').at(-1) ?? '0')
            : 0;
        const gap = Number.isFinite(parsedGap) ? parsedGap : 0;
        const heights = new Map<number, number>();
        body?.querySelectorAll<HTMLTableRowElement>('tr[data-index]').forEach((row) => {
            heights.set(Number(row.dataset.index), getRowHeight(row, gap));
        });
        return {gap, heights};
    }, [body, virtual]);

const VirtualTableBody = ({count, columns, rowIds, renderRow, footer}: Props) => {
    const virtual = count > virtualThreshold;
    const [body, setBody] = useState<HTMLTableSectionElement | null>(null);
    const layout = useTableViewport(body);
    const margin = layout?.margin ?? 0;
    const [focused, setFocused] = useState(-1);
    const rowMeasurements = useRowMeasurements(body, virtual);
    const options = {
        count,
        estimateSize: (index: number) =>
            rowMeasurements.heights.get(index) ?? rowMeasurements.heights.get(0) ?? estimatedHeight,
        measureElement: (row: HTMLTableRowElement, entry: ResizeObserverEntry | undefined) => {
            const height = entry?.borderBoxSize?.[0]?.blockSize;
            return height !== undefined && height > 0
                ? height + rowMeasurements.gap
                : getRowHeight(row, rowMeasurements.gap);
        },
        getItemKey: useCallback((index: number) => rowIds[index], [rowIds]),
        overscan: 6,
        // Keep observer-driven React updates out of ResizeObserver delivery.
        useAnimationFrameWithResizeObserver: true,
        scrollMargin: margin,
        initialOffset: () => layout?.scroll?.scrollTop ?? window.scrollY,
        rangeExtractor: useCallback(
            (range: Parameters<typeof defaultRangeExtractor>[0]) => {
                const indexes = defaultRangeExtractor(range);
                return focused < 0 || focused >= count
                    ? indexes
                    : [...new Set([...indexes, focused])].sort((a, b) => a - b);
            },
            [focused, count],
        ),
    };
    const element = useVirtualizer({
        ...options,
        enabled: Boolean(layout?.scroll),
        getScrollElement: () => layout?.scroll ?? null,
    });
    const windowRows = useWindowVirtualizer({
        ...options,
        enabled: Boolean(layout && !layout.scroll),
    });
    const rows = layout?.scroll ? element : windowRows;
    // Fully rendered rows use browser scroll anchoring, without virtual spacer compensation.
    rows.shouldAdjustScrollPositionOnItemSizeChange = virtual ? undefined : skipScrollAdjustment;
    const items = rows.getVirtualItems();
    const total = layout ? rows.getTotalSize() : count * estimatedHeight;
    const lastEnd = items.length ? items[items.length - 1].end - margin : 0;
    const renderedRows = virtual
        ? items
        : rowIds.map((key, index) => ({key, index, start: 0, end: 0}));
    return (
        <tbody
            ref={setBody}
            onFocusCapture={(event) => {
                if (isElement(event.target)) {
                    const row = event.target.closest<HTMLTableRowElement>('tr[data-index]');
                    if (row) setFocused(Number(row.dataset.index));
                }
            }}
            onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setFocused(-1);
            }}
        >
            {renderedRows.map((item, index) => (
                <Fragment key={item.key}>
                    <Spacer
                        columns={columns}
                        height={
                            virtual
                                ? item.start - (index ? renderedRows[index - 1].end : margin)
                                : 0
                        }
                    />
                    {renderRow(item.index, rows.measureElement)}
                </Fragment>
            ))}
            {virtual && <Spacer columns={columns} height={total - lastEnd} />}
            {footer}
        </tbody>
    );
};

/** Keep the existing semantic table and scroll owner while bounding long lists. */
export const TableBody = (props: Props) => (
    <NativeGlassScrollContent>
        {props.virtualize ? (
            <VirtualTableBody {...props} />
        ) : (
            <tbody>
                {Array.from({length: props.count}, (_, index) => props.renderRow(index))}
                {props.footer}
            </tbody>
        )}
    </NativeGlassScrollContent>
);
