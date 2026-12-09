import {render, screen} from '@testing-library/react';
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {Card} from '../../core';
import {SummaryCard} from './SummaryCard';

describe('Card', () => {
    it('pads its content by default and not when asked', () => {
        const {container} = render(
            <>
                <Card>Padded</Card>
                <Card padding="none">Rows</Card>
            </>,
        );
        const [padded, bare] = container.querySelectorAll('.dg-card');
        expect(padded).toHaveAttribute('data-padding', 'md');
        expect(bare).toHaveAttribute('data-padding', 'none');
        const scss = readFileSync('src/core/core.scss', 'utf8');
        expect(scss).toMatch(
            /\.dg-card\[data-padding='md'\]\s*\{\s*padding:\s*var\(--dg-space-4\)/,
        );
    });

    it('draws a table card without padding', async () => {
        const {default: CardTable} = await import('../RecordTable/Table');
        const {container} = render(
            <CardTable data={[]} emptyMessage="" columns={[{id: 'a', template: () => null}]} />,
        );
        expect(container.querySelector('.dg-card')).toHaveAttribute('data-padding', 'none');
    });
});

describe('SummaryCard', () => {
    it('shows the name, the figure, the share and its lines', () => {
        render(
            <SummaryCard
                title="Left to receive"
                value="12 000 ₽"
                progress={{value: 40, label: 'Received share', tone: 'warning'}}
                lines={[
                    {id: 'paid', text: 'Received 8 000 ₽'},
                    {id: 'late', text: 'Overdue 2 000 ₽', tone: 'danger'},
                ]}
            />,
        );
        expect(screen.getByRole('group')).toHaveClass('dg-card');
        expect(screen.getByRole('group')).toHaveAttribute('data-padding', 'md');
        expect(screen.getByText('12 000 ₽')).toBeInTheDocument();
        expect(screen.getByRole('progressbar', {name: 'Received share'})).toHaveAttribute(
            'aria-valuenow',
            '40',
        );
        expect(screen.getByText('Overdue 2 000 ₽').closest('.dg-text')).toHaveClass(
            'dg-text--danger',
        );
    });

    it('holds the figure place while it loads', () => {
        const {container} = render(<SummaryCard title="Left to pay" value={undefined} />);
        expect(container.querySelector('.dg-summary-card__skeleton')).not.toBeNull();
        expect(container.querySelector('.dg-progress')).toBeNull();
    });
});
