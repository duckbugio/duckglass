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

    it('puts the scale under the bar and a figure row below a hairline', () => {
        const {container} = render(
            <SummaryCard
                title="Left to receive"
                value="18 280 ₽"
                progress={{
                    value: 38,
                    label: 'Received share',
                    start: 'Received 11 400 ₽',
                    end: 'of 29 680 ₽',
                }}
                lines={[{id: 'late', text: 'Overdue', value: '7 500 ₽', tone: 'danger'}]}
            />,
        );
        const scale = container.querySelector('.dg-summary-card__scale');
        expect(scale?.children[0]).toHaveTextContent('Received 11 400 ₽');
        expect(scale?.children[1]).toHaveTextContent('of 29 680 ₽');
        const row = container.querySelector('.dg-summary-card__rows .dg-summary-card__row');
        expect(row?.querySelector('.dg-summary-card__row-name')).toHaveTextContent('Overdue');
        expect(row?.querySelector('.dg-summary-card__row-value')).toHaveTextContent('7 500 ₽');
        expect(container.querySelector('.dg-summary-card__line')).toBeNull();
    });
});
