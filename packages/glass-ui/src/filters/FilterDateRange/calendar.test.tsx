import {fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {dateTime} from '@duckbugio/glass-intl/date';
import {getTimeZone, setTimeZone} from '@duckbugio/glass-intl/timezone';
import {monthDays, rangeForDays} from './calendar';
import {FilterDateRange} from '.';

const timezone = getTimeZone();
afterEach(() => setTimeZone(timezone));
describe('period filter', () => {
    it('includes the entire final day and orders reversed selections across DST', () => {
        setTimeZone('America/New_York');
        const range = rangeForDays('2026-03-09', '2026-03-08');
        expect(range.timeFrom).toBe(dateTime('2026-03-08').valueOf() / 1000);
        expect(range.timeTo).toBe(dateTime('2026-03-10').valueOf() / 1000 - 1);
        expect(Number(range.timeTo) - Number(range.timeFrom) + 1).toBe(47 * 3600);
    });
    it('builds a Monday-first calendar with unique days', () => {
        const days = monthDays('2026-09-01');
        expect(days[0].format('YYYY-MM-DD')).toBe('2026-08-31');
        expect(new Set(days.map((date) => date.format('YYYY-MM-DD'))).size).toBe(42);
    });
    it('applies both bounds together only after choosing the second date and clears together', () => {
        const onChange = vi.fn();
        const initial = rangeForDays('2026-09-01', '2026-09-08');
        render(<FilterDateRange {...initial} onChange={onChange} />);
        fireEvent.click(screen.getByRole('button', {name: 'Date range'}));
        fireEvent.click(screen.getByRole('button', {name: 'September 5, 2026'}));
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', {name: 'September 7, 2026'}));
        expect(onChange).toHaveBeenCalledWith(rangeForDays('2026-09-05', '2026-09-07'));
        fireEvent.click(screen.getByRole('button', {name: 'Date range'}));
        fireEvent.click(screen.getByRole('button', {name: 'Clear'}));
        expect(onChange).toHaveBeenLastCalledWith({timeFrom: null, timeTo: null});
    });
});
