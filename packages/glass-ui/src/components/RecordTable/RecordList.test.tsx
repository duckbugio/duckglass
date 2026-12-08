import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {RecordItem, RecordListSkeleton} from './RecordList';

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
