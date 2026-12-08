import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {RecordTableSkeleton} from './RecordTableSkeleton';

const columns = [{id: 'message', name: 'Message'}];

describe('record table pending tracks', () => {
    it('uses the real selection track without mounting interactive checkboxes', () => {
        const {container} = render(
            <RecordTableSkeleton columns={columns} compact={false} selection />,
        );
        expect(container.querySelector('th')).toHaveClass('dg-table__selection');
        const cells = container.querySelectorAll('td.dg-table__selection');
        expect(cells).toHaveLength(8);
        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
        expect(container.querySelector('[aria-busy]')).toHaveAttribute('aria-busy', 'true');
    });

    it('preserves hidden headers and the caller-owned message structure', () => {
        const {container} = render(
            <RecordTableSkeleton
                columns={columns}
                compact
                hideHeader
                messageSkeleton={<span className="event-time-track" />}
            />,
        );
        expect(screen.queryByRole('columnheader')).not.toBeInTheDocument();
        expect(container.querySelectorAll('.event-time-track')).toHaveLength(8);
        expect(container.querySelector('.dg-record-table__row-footer')).toBeNull();
    });
});
