import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {RecordItem, RecordList, RecordListSkeleton} from './RecordList';

describe('RecordItem', () => {
    it('keeps the plain layout without a leading mark', () => {
        const {container} = render(<RecordItem title="Invoice 1042">Ada · 3 Dec</RecordItem>);
        expect(container.querySelector('.dg-record--leading')).toBeNull();
        expect(container.querySelector('.dg-record > .dg-record__heading')).not.toBeNull();
    });

    it('puts a leading mark in its own box beside the title and meta', () => {
        const {container} = render(
            <RecordItem leading={<span>mark</span>} title="Invoice 1042" trailing="$120">
                Ada · 3 Dec
            </RecordItem>,
        );
        const record = container.querySelector('.dg-record--leading');
        expect(record?.firstElementChild).toHaveClass('dg-record__leading');
        expect(screen.getByText('mark').parentElement).toHaveClass('dg-record__leading');
        expect(screen.getByText('Invoice 1042').closest('.dg-record__main')).not.toBeNull();
        expect(screen.getByText('Ada · 3 Dec').closest('.dg-record__main')).not.toBeNull();
    });

    it('draws the leading box in the skeleton of a list whose rows lead with a mark', () => {
        const {container} = render(<RecordListSkeleton leading />);
        expect(container.querySelector('.dg-record__leading')).not.toBeNull();
    });
});

describe('RecordList', () => {
    let opened: string[] = [];
    const items = [
        {id: '1', title: 'Ada'},
        {id: '2', title: 'Grace'},
    ];
    const link = (item: {id: string}) => ({
        href: `/invoices?invoice=${item.id}`,
        onClick: (event: {preventDefault: () => void; metaKey?: boolean}) => {
            if (!event.metaKey) {
                event.preventDefault();
                opened.push(item.id);
            }
        },
    });

    it('makes each row a real link named by the row, and marks the open record', () => {
        opened = [];
        render(
            <RecordList
                items={items}
                renderItem={(item) => <RecordItem title={item.title}>meta</RecordItem>}
                rowLink={link}
                activeId="2"
            />,
        );
        const links = screen.getAllByRole('link');
        expect(links.map((anchor) => anchor.getAttribute('href'))).toEqual([
            '/invoices?invoice=1',
            '/invoices?invoice=2',
        ]);
        expect(links[0]).toHaveAccessibleName(expect.stringContaining('Ada'));
        expect(links[1]).toHaveAttribute('aria-current', 'true');
        expect(links[1].closest('tr')).toHaveAttribute('data-active', 'true');
        expect(links[0].closest('tr')).not.toHaveAttribute('data-active');
        fireEvent.click(links[0]);
        expect(opened).toEqual(['1']);
        // A modified click is the browser's: a new tab, not the sheet in place.
        const modified = new MouseEvent('click', {bubbles: true, cancelable: true, metaKey: true});
        links[1].dispatchEvent(modified);
        expect(opened).toEqual(['1']);
        expect(modified.defaultPrevented).toBe(false);
    });

    it('keeps a row that opens nothing a plain row', () => {
        render(
            <RecordList
                items={items}
                renderItem={(item) => <RecordItem title={item.title}>meta</RecordItem>}
                rowLink={link}
                canOpen={(item) => item.id === '1'}
            />,
        );
        expect(screen.getAllByRole('link')).toHaveLength(1);
    });
});

describe('RecordList with a title', () => {
    const rows = [{id: '1'}, {id: '2'}];

    it('names its group with a heading and its figure trailing', () => {
        render(
            <RecordList
                items={rows}
                title="Anna Smith"
                aside="12 000 ₽"
                renderItem={(item) => <RecordItem title={item.id}>meta</RecordItem>}
            />,
        );
        const group = screen.getByRole('region', {name: 'Anna Smith'});
        expect(group).toHaveClass('dg-record-group');
        expect(screen.getByRole('heading', {level: 2, name: 'Anna Smith'})).toHaveClass(
            'dg-record-group__title',
        );
        expect(screen.getByText('12 000 ₽')).toHaveClass('dg-record-group__aside');
        expect(group.querySelector('.dg-record-table')).not.toBeNull();
    });

    it('draws no group without a title', () => {
        const {container} = render(
            <RecordList items={rows} renderItem={(item) => <span>{item.id}</span>} />,
        );
        expect(container.querySelector('.dg-record-group')).toBeNull();
    });
});
