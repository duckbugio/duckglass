import {type MouseEvent, useCallback, useState} from 'react';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Table, type TableColumnConfig} from './data';
import {isHTMLTag} from '../lib/dom/guards';

beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(88);
});
afterEach(() => vi.restoreAllMocks());

const data = Array.from({length: 500}, (_, index) => ({id: `row-${index}`, title: `Row ${index}`}));
const columns = [{id: 'title', name: 'Title'}];
const configuredViewports = new WeakSet<HTMLElement>();
const configureViewport = (node: HTMLElement | null, height = 44000) => {
    if (!node || configuredViewports.has(node)) return;
    Object.defineProperties(node, {
        clientHeight: {value: 352},
        scrollHeight: {value: height},
        offsetHeight: {value: 352},
        offsetWidth: {value: 800},
    });
    configuredViewports.add(node);
};

const LongTable = ({
    onClick = vi.fn(),
    scrollBody = false,
    rows = data,
    count = rows.length,
    tableColumns = columns,
}: {
    rows?: typeof data;
    tableColumns?: TableColumnConfig<(typeof data)[number]>[];
    scrollBody?: boolean;
    count?: number;
    onClick?: (
        item: (typeof data)[number],
        index: number,
        event: MouseEvent<HTMLTableRowElement>,
    ) => void;
}) => {
    const [selected, setSelected] = useState<string[]>([]);
    const configureContainer = useCallback(
        (node: HTMLDivElement | null) => {
            configureViewport(node, rows.length * 88);
            const table = node?.querySelector('table');
            if (table) table.style.borderSpacing = '0px';
            if (scrollBody) {
                const body = node?.querySelector('tbody');
                if (body) {
                    configureViewport(body, rows.length * 88);
                    body.style.overflowY = 'auto';
                }
            }
        },
        [scrollBody, count, rows.length],
    );
    return (
        <div ref={configureContainer} data-testid="viewport" style={{overflowY: 'auto'}}>
            <output data-testid="selection">{selected.length}</output>
            <Table
                data={rows.slice(0, count)}
                columns={tableColumns}
                virtualize
                selectedIds={selected}
                onSelectionChange={setSelected}
                getRowDescriptor={(row) => ({id: row.id})}
                onRowClick={onClick}
                footer={<span>Load more</span>}
            />
        </div>
    );
};

describe('shared virtual table body', () => {
    it('preserves column layout classes in both header and data cells', () => {
        render(
            <Table
                data={[{title: 'Item'}]}
                columns={[{id: 'title', name: 'Title', className: 'column-track'}]}
            />,
        );
        expect(screen.getByRole('columnheader', {name: 'Title'})).toHaveClass('column-track');
        expect(screen.getByRole('cell', {name: 'Item'})).toHaveClass('column-track');
    });

    it.each([500, 50000])(
        'bounds %s rendered rows while preserving offscreen selection and original indexes',
        async (count) => {
            const rows =
                count === 500
                    ? data
                    : Array.from({length: count}, (_, index) => ({
                          id: `row-${index}`,
                          title: `Row ${index}`,
                      }));
            const lastIndex = count - 1;
            const lastTitle = `Row ${lastIndex}`;
            const onClick = vi.fn();
            const {container} = render(<LongTable rows={rows} onClick={onClick} />);
            await screen.findByText('Row 0');
            expect(container.querySelectorAll('tr[data-index]').length).toBeLessThan(30);
            expect(screen.queryByText(lastTitle)).not.toBeInTheDocument();
            const selectAll = screen.getByRole('checkbox', {name: 'Select all'});
            fireEvent.click(selectAll);
            expect(screen.getByTestId('selection')).toHaveTextContent(String(count));
            expect(selectAll).toBeChecked();
            const viewport = screen.getByTestId('viewport');
            viewport.scrollTop = count * 88 - 352;
            fireEvent.scroll(viewport);
            await screen.findByText(lastTitle);
            const last = container.querySelector(`tr[data-index="${lastIndex}"]`);
            expect(last).not.toBeNull();
            expect(last?.querySelector('input')).toBeChecked();
            fireEvent.click(screen.getByText(lastTitle));
            expect(onClick).toHaveBeenCalledWith(rows[lastIndex], lastIndex, expect.anything());
            expect(container.querySelectorAll('tr[data-index]').length).toBeLessThan(30);
            expect(container.querySelector('tbody')?.lastElementChild).toHaveClass(
                'dg-table__footer',
            );
            fireEvent.click(selectAll);
            expect(screen.getByTestId('selection')).toHaveTextContent('0');
            expect(selectAll).not.toBeChecked();
            expect(last?.querySelector('input')).not.toBeChecked();
        },
    );

    it('uses the table body when it scrolls inside another scrollable container', async () => {
        const {container} = render(<LongTable scrollBody />);
        await screen.findByText('Row 0');
        const viewport = screen.getByTestId('viewport');
        viewport.scrollTop = 176;
        fireEvent.scroll(viewport);
        expect(screen.getByText('Row 0')).toBeInTheDocument();
        const body = container.querySelector('tbody');
        expect(body).not.toBeNull();
        if (!body) throw new Error('Missing table body');
        body.scrollTop = 22000;
        fireEvent.scroll(body);
        await screen.findByText('Row 250');
        fireEvent(window, new Event('resize'));
        expect(screen.getByText('Row 250')).toBeInTheDocument();
        body.scrollTop = 44000 - 352;
        fireEvent.scroll(body);
        await screen.findByText('Row 499');
        expect(screen.queryByText('Row 0')).not.toBeInTheDocument();
        expect(viewport.scrollTop).toBe(176);
        expect(container.querySelectorAll('tr[data-index]').length).toBeLessThan(30);
        body.scrollTop = 0;
        fireEvent.scroll(body);
        await screen.findByText('Row 0');
        expect(screen.queryByText('Row 499')).not.toBeInTheDocument();
    });

    it('starts body virtualization when a new page crosses the threshold', async () => {
        const {container, rerender} = render(<LongTable scrollBody count={100} />);
        expect(container.querySelectorAll('tr[data-index]')).toHaveLength(100);
        const originalBody = container.querySelector('tbody');
        if (!originalBody) throw new Error('Missing table body');
        originalBody.scrollTop = 6000;
        fireEvent.scroll(originalBody);
        rerender(<LongTable scrollBody count={114} />);
        await screen.findByText('Row 70');
        expect(container.querySelectorAll('tr[data-index]').length).toBeLessThan(30);
        const body = container.querySelector('tbody');
        if (!body) throw new Error('Missing table body');
        expect(body).toBe(originalBody);
        expect(body.scrollTop).toBe(6000);
        expect(screen.queryByText('Row 0')).not.toBeInTheDocument();
        body.scrollTop = 114 * 88 - 352;
        fireEvent.scroll(body);
        await screen.findByText('Row 113');
        rerender(<LongTable scrollBody count={214} />);
        body.scrollTop = 214 * 88 - 352;
        fireEvent.scroll(body);
        await screen.findByText('Row 213');
        expect(container.querySelectorAll('tr[data-index]').length).toBeLessThan(30);
    });

    it('retains the focused input when a new page starts virtualization', async () => {
        const {container, rerender} = render(<LongTable count={100} />);
        const checkbox = container.querySelector<HTMLInputElement>('tr[data-index="0"] input');
        if (!checkbox) throw new Error('Missing checkbox');
        act(() => checkbox.focus());
        const viewport = screen.getByTestId('viewport');
        viewport.scrollTop = 6000;
        fireEvent.scroll(viewport);
        rerender(<LongTable count={120} />);
        await screen.findByText('Row 70');
        expect(document.activeElement).toBe(checkbox);
        expect(container.querySelector('tr[data-index="0"] input')).toBe(checkbox);
        expect(viewport.scrollTop).toBe(6000);
    });

    it('retains a focused row when scrolling it outside the rendered range', async () => {
        const {container} = render(<LongTable />);
        await screen.findByText('Row 0');
        const first = container.querySelector<HTMLTableRowElement>('tr[data-index="0"]');
        const checkbox = first?.querySelector('input');
        expect(checkbox).toBeTruthy();
        act(() => checkbox?.focus());
        const viewport = screen.getByTestId('viewport');
        viewport.scrollTop = 30000;
        fireEvent.scroll(viewport);
        await waitFor(() => expect(screen.queryByText('Row 300')).not.toBeInTheDocument());
        await screen.findByText('Row 340');
        expect(checkbox).toHaveFocus();
        expect(first).toBeInTheDocument();
        expect(container.querySelectorAll('tr[data-index]').length).toBeLessThan(30);
    });

    it('keeps short tables and tables that do not opt in fully rendered', () => {
        const {container, rerender} = render(
            <Table data={data.slice(0, 100)} columns={columns} virtualize />,
        );
        expect(container.querySelectorAll('tr[data-index]')).toHaveLength(100);
        rerender(<Table data={data} columns={columns} />);
        expect(container.querySelectorAll('tr[data-index]')).toHaveLength(500);
    });
});

it('highlights the active event without introducing a selection checkbox', () => {
    const {container} = render(
        <Table
            data={data.slice(0, 2)}
            columns={columns}
            selectedIds={['row-1']}
            getRowDescriptor={(row) => ({id: row.id})}
        />,
    );
    expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(0);
    expect(container.querySelector('tr[data-index="1"]')).toHaveClass('dg-table__row--selected');
    expect(container.querySelector('tr[data-index="0"]')).not.toHaveClass(
        'dg-table__row--selected',
    );
});

it('reuses retained row cells during scrolling while updating selection, data and callbacks', async () => {
    const template = vi.fn((row: (typeof data)[number]) => row.title);
    const tableColumns = [{id: 'title', name: 'Title', template}];
    const oldClick = vi.fn();
    const newClick = vi.fn();
    const {container, rerender} = render(
        <LongTable tableColumns={tableColumns} onClick={oldClick} />,
    );
    await screen.findByText('Row 5');
    template.mockClear();
    const viewport = screen.getByTestId('viewport');
    viewport.scrollTop = 352;
    fireEvent.scroll(viewport);
    await screen.findByText('Row 13');
    expect(template.mock.calls.some(([row]) => row.id === 'row-5')).toBe(false);
    const checkbox = container.querySelector<HTMLInputElement>('tr[data-index="5"] input');
    if (!checkbox) throw new Error('Missing retained row checkbox');
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    const updated = data.map((row) => (row.id === 'row-5' ? {...row, title: 'Updated row'} : row));
    rerender(<LongTable rows={updated} tableColumns={tableColumns} onClick={newClick} />);
    fireEvent.click(await screen.findByText('Updated row'));
    expect(newClick).toHaveBeenCalledWith(updated[5], 5, expect.anything());
    expect(oldClick).not.toHaveBeenCalled();
    expect(container.querySelector('tr[data-index="5"] input')).toBeChecked();
});

const installRowObservers = () => {
    const observers: Array<{targets: Set<Element>; emit: (entry: ResizeObserverEntry) => void}> =
        [];
    class Observer implements ResizeObserver {
        readonly targets = new Set<Element>();
        constructor(callback: ResizeObserverCallback) {
            observers.push({targets: this.targets, emit: (entry) => callback([entry], this)});
        }
        observe = (target: Element) => this.targets.add(target);
        unobserve = (target: Element) => this.targets.delete(target);
        disconnect = () => this.targets.clear();
    }
    vi.stubGlobal('ResizeObserver', Observer);
    return observers;
};

it('uses observer border-box height without rereading row geometry', async () => {
    const observers = installRowObservers();
    try {
        const {container} = render(<LongTable />);
        await screen.findByText('Row 0');
        const row = container.querySelector<HTMLTableRowElement>('tr[data-index="0"]');
        if (!row) throw new Error('Missing measured row');
        const observer = observers.find((candidate) => candidate.targets.has(row));
        if (!observer) throw new Error('Missing row observer');
        const read = vi.spyOn(row, 'getBoundingClientRect');
        const entry = {
            target: row,
            borderBoxSize: [{blockSize: 88.25, inlineSize: 800}],
            contentBoxSize: [],
            devicePixelContentBoxSize: [],
            contentRect: new DOMRectReadOnly(0, 0, 800, 88.25),
        };
        await act(async () => {
            observer.emit(entry);
            await new Promise(requestAnimationFrame);
        });
        expect(read).not.toHaveBeenCalled();
        await act(async () => {
            observer.emit({...entry, borderBoxSize: []});
            await new Promise(requestAnimationFrame);
        });
        expect(read).toHaveBeenCalled();
    } finally {
        vi.unstubAllGlobals();
    }
});

it('only compensates row resizing while markup is virtual, including threshold transitions', async () => {
    const observers = installRowObservers();
    let height = 88;
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return isHTMLTag(this, 'tr') && this.dataset.index === '0' ? height : 88;
    });
    try {
        const {container, rerender} = render(<LongTable scrollBody count={30} />);
        await screen.findByText('Row 0');
        const body = container.querySelector('tbody');
        if (!body) throw new Error('Missing table body');
        const scrollTo = vi.fn((options: ScrollToOptions) => {
            body.scrollTop = options.top ?? body.scrollTop;
        });
        Object.defineProperty(body, 'scrollTo', {configurable: true, value: scrollTo});
        for (const count of [30, 100, 114, 100]) {
            rerender(<LongTable scrollBody count={count} />);
            expect(container.querySelector('tbody')).toBe(body);
            body.scrollTop = 352;
            fireEvent.scroll(body);
            const row = container.querySelector<HTMLTableRowElement>('tr[data-index="0"]');
            if (!row) throw new Error('Missing retained measured row');
            const observer = observers.find((candidate) => candidate.targets.has(row));
            if (!observer) throw new Error('Missing row observer');
            scrollTo.mockClear();
            height += 20;
            const measuredHeight = height;
            await act(async () => {
                observer.emit({
                    target: row,
                    borderBoxSize: [{blockSize: measuredHeight, inlineSize: 800}],
                    contentBoxSize: [],
                    devicePixelContentBoxSize: [],
                    contentRect: new DOMRectReadOnly(0, 0, 800, measuredHeight),
                });
                await new Promise(requestAnimationFrame);
            });
            expect(body.scrollTop).toBe(count > 100 ? 372 : 352);
            if (count > 100) {
                expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({top: 372}));
            } else {
                expect(scrollTo).not.toHaveBeenCalled();
            }
        }
    } finally {
        vi.unstubAllGlobals();
    }
});
