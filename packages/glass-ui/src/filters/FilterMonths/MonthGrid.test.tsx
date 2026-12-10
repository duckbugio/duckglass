import {fireEvent, render, screen} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import {MonthGrid} from './MonthGrid';

const options = ['2025-11', '2025-12', '2026-01', '2026-02'].map((value) => ({
    value,
    content: value,
}));

it('shows the chosen year, picks an available month and closes', () => {
    const onChange = vi.fn();
    const onClose = vi.fn();
    render(
        <MonthGrid options={options} value={['2026-01']} onChange={onChange} onClose={onClose} />,
    );
    expect(screen.getByText('2026')).toBeInTheDocument();
    expect(screen.getAllByRole('button', {pressed: true})).toHaveLength(1);
    const months = screen.getAllByRole('button').slice(2);
    expect(months).toHaveLength(12);
    expect(months[2]).toBeDisabled();
    fireEvent.click(months[1]);
    expect(onChange).toHaveBeenCalledWith(['2026-02']);
    expect(onClose).toHaveBeenCalled();
});

it('moves between the years that have months and stops at the ends', () => {
    render(
        <MonthGrid options={options} value={['2026-01']} onChange={vi.fn()} onClose={vi.fn()} />,
    );
    const [previous, next] = screen.getAllByRole('button');
    expect(next).toBeDisabled();
    fireEvent.click(previous);
    expect(screen.getByText('2025')).toBeInTheDocument();
    expect(previous).toBeDisabled();
});
