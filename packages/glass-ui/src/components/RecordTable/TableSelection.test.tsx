import {useState} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import TableSelection from './TableSelection';

const SelectionTable = ({extended = false}: {extended?: boolean}) => {
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    return (
        <TableSelection
            variant="records"
            data={[
                {id: 'one', title: 'First'},
                {id: 'two', title: 'Second'},
                ...(extended
                    ? [
                          {id: 'three', title: 'Third'},
                          {id: 'four', title: 'Fourth'},
                      ]
                    : []),
            ]}
            columns={[{id: 'title', name: 'Title', template: (row) => row.title}]}
            emptyMessage="Empty"
            selectedIds={selectedIds}
            onSelectionChange={setSelectedIds}
            getRowDescriptor={(row) => ({id: row.id})}
        />
    );
};

describe('selectable record table', () => {
    it('shows only the empty state until rows arrive, then restores the column headers', () => {
        const props = {
            columns: [{id: 'title', name: 'Title'}],
            emptyMessage: 'No signals',
            emptyDescription: 'Change the filters',
        };
        const {rerender} = render(<TableSelection {...props} variant="records" data={[]} />);
        expect(screen.getByText('No signals')).toBeVisible();
        expect(screen.queryByRole('columnheader')).not.toBeInTheDocument();
        rerender(<TableSelection {...props} variant="records" data={[{title: 'First'}]} />);
        expect(screen.getByRole('columnheader', {name: 'Title'})).toBeVisible();
        expect(screen.queryByText('No signals')).not.toBeInTheDocument();
    });

    it('hints at the filters when the empty state has no description of its own', () => {
        render(
            <TableSelection
                variant="records"
                columns={[{id: 'title', name: 'Title'}]}
                emptyMessage="No signals"
                data={[]}
            />,
        );
        expect(
            screen.getByText('Try changing the filters, search query, or date range.'),
        ).toBeVisible();
    });

    it('selects individual rows and all rows through the shared table', () => {
        render(<SelectionTable />);
        const checkboxes = screen.getAllByRole('checkbox');
        expect(checkboxes).toHaveLength(3);
        fireEvent.click(checkboxes[1]);
        expect(checkboxes[1]).toBeChecked();
        expect(checkboxes[2]).not.toBeChecked();
        fireEvent.click(checkboxes[0]);
        expect(checkboxes[1]).toBeChecked();
        expect(checkboxes[2]).toBeChecked();
        fireEvent.click(checkboxes[0]);
        expect(checkboxes[1]).not.toBeChecked();
        expect(checkboxes[2]).not.toBeChecked();
    });
});

it('selects and deselects Shift ranges in both directions without clearing other rows', () => {
    render(<SelectionTable extended />);
    const rows = screen.getAllByRole('checkbox').slice(1);
    fireEvent.click(rows[3]);
    fireEvent.click(rows[0]);
    fireEvent.click(rows[2], {shiftKey: true});
    rows.forEach((row) => expect(row).toBeChecked());
    fireEvent.click(rows[0], {shiftKey: true});
    rows.slice(0, 3).forEach((row) => expect(row).not.toBeChecked());
    expect(rows[3]).toBeChecked();
});

it('treats Shift without an anchor as a single selection and resets the anchor after select-all', () => {
    render(<SelectionTable extended />);
    const [all, ...rows] = screen.getAllByRole('checkbox');
    fireEvent.click(rows[2], {shiftKey: true});
    expect(rows[2]).toBeChecked();
    expect(rows[0]).not.toBeChecked();
    fireEvent.click(all);
    fireEvent.click(all);
    fireEvent.click(rows[0], {shiftKey: true});
    expect(rows[0]).toBeChecked();
    rows.slice(1).forEach((row) => expect(row).not.toBeChecked());
});

it('supports Shift-clicking the visible checkbox mark', () => {
    const {container} = render(<SelectionTable extended />);
    const marks = container.querySelectorAll('tbody .dg-check__mark');
    fireEvent.click(marks[0]);
    fireEvent.click(marks[3], {shiftKey: true});
    screen
        .getAllByRole('checkbox')
        .slice(1)
        .forEach((row) => expect(row).toBeChecked());
});
