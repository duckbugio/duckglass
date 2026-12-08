import {describe, expect, it} from 'vitest';

import {dateTime, parseDateInput} from '../src/date.js';

const NY = 'America/New_York';

describe('dateTime', () => {
    it('formats numeric tokens and literals on the zone wall clock', () => {
        const value = dateTime('2026-03-08T16:04:05.007Z', NY);
        expect(value.format('YYYY-MM-DD')).toBe('2026-03-08');
        expect(value.format('YYYY-MM-DDTHH:mm')).toBe('2026-03-08T12:04');
        expect(value.format('H:m:s.SSS')).toBe('12:4:5.007');
        expect(value.format('hh:mm A [at] D/M/YY')).toBe('12:04 PM at 8/3/26');
        expect(value.format('Z ZZ')).toBe('-04:00 -0400');
        expect(value.format()).toBe('2026-03-08T12:04:05-04:00');
        expect(value.format('d')).toBe('0');
        expect([value.year(), value.month(), value.date(), value.day(), value.hour()]).toEqual([
            2026, 2, 8, 0, 12,
        ]);
        expect(value.utcOffset()).toBe(-240);
        expect(value.toDate()).toEqual(new Date('2026-03-08T16:04:05.007Z'));
    });

    it('reads unzoned strings in the zone and zoned strings as instants', () => {
        expect(parseDateInput('2026-03-08', NY)).toBe(Date.parse('2026-03-08T05:00:00Z'));
        expect(parseDateInput('2026-07-01T09:30', NY)).toBe(Date.parse('2026-07-01T13:30:00Z'));
        expect(parseDateInput('2026-07-01T09:30:15.5', 'UTC')).toBe(
            Date.parse('2026-07-01T09:30:15.500Z'),
        );
        expect(parseDateInput('2026-07-01T09:30:00+02:00', NY)).toBe(
            Date.parse('2026-07-01T07:30:00Z'),
        );
        expect(dateTime('garbage', NY).isValid()).toBe(false);
        expect(dateTime('garbage', NY).format('YYYY')).toBe('Invalid Date');
    });

    it('moves a skipped wall time forward and takes the first of a repeated one', () => {
        // 02:30 does not exist on 8 March in New York; 01:30 happens twice on 1 November.
        expect(dateTime('2026-03-08T02:30', NY).toISOString()).toBe('2026-03-08T07:30:00.000Z');
        expect(dateTime('2026-11-01T01:30', NY).toISOString()).toBe('2026-11-01T05:30:00.000Z');
    });

    it('takes the start and end of units', () => {
        const value = dateTime('2026-11-01T15:45:30.250Z', NY);
        expect(value.startOf('day').toISOString()).toBe('2026-11-01T04:00:00.000Z');
        expect(value.endOf('day').toISOString()).toBe('2026-11-02T04:59:59.999Z');
        expect(value.startOf('month').toISOString()).toBe('2026-11-01T04:00:00.000Z');
        expect(value.startOf('year').toISOString()).toBe('2026-01-01T05:00:00.000Z');
        expect(value.startOf('hour').toISOString()).toBe('2026-11-01T15:00:00.000Z');
        expect(value.startOf('minute').toISOString()).toBe('2026-11-01T15:45:00.000Z');
        expect(value.startOf('second').toISOString()).toBe('2026-11-01T15:45:30.000Z');
        expect(
            dateTime('2026-09-06T01:00:00Z', 'Asia/Kathmandu').startOf('day').toISOString(),
        ).toBe('2026-09-05T18:15:00.000Z');
    });

    it('takes the start of an hour in the repeated DST hour and in a 45-minute offset zone', () => {
        // 06:15Z is the second 01:15 in New York on 1 November (EST); 05:15Z the first (EDT).
        expect(dateTime('2026-11-01T06:15:00Z', NY).startOf('hour').toISOString()).toBe(
            '2026-11-01T06:00:00.000Z',
        );
        expect(dateTime('2026-11-01T05:15:00Z', NY).startOf('hour').toISOString()).toBe(
            '2026-11-01T05:00:00.000Z',
        );
        expect(dateTime('2026-11-01T06:15:00Z', NY).endOf('hour').toISOString()).toBe(
            '2026-11-01T06:59:59.999Z',
        );
        expect(
            dateTime('2026-09-06T01:20:00Z', 'Asia/Kathmandu').startOf('hour').toISOString(),
        ).toBe('2026-09-06T01:15:00.000Z');
    });

    it('adds exact and calendar units', () => {
        const value = dateTime('2026-01-31T12:00', NY);
        expect(value.add(1, 'month').format('YYYY-MM-DD HH:mm')).toBe('2026-02-28 12:00');
        expect(value.add(13, 'month').format('YYYY-MM-DD')).toBe('2027-02-28');
        expect(value.subtract(2, 'month').format('YYYY-MM-DD')).toBe('2025-11-30');
        expect(value.add(1, 'year').format('YYYY-MM-DD')).toBe('2027-01-31');
        expect(value.add(61, 'day').format('YYYY-MM-DD')).toBe('2026-04-02');
        expect(value.add(2, 'week').format('YYYY-MM-DD')).toBe('2026-02-14');
        expect(value.add(4, 'hour').format('HH:mm')).toBe('16:00');
        // Across the spring change an exact day is 24 h, a calendar day 23 h.
        const saturday = dateTime('2026-03-07T12:00', NY);
        expect(saturday.add(24, 'hour').format('HH:mm')).toBe('13:00');
        expect(saturday.add(1, 'day').format('HH:mm')).toBe('12:00');
        expect(saturday.inZone('UTC').format('HH:mm')).toBe('17:00');
    });

    it('handles leap years and years before 100', () => {
        expect(dateTime('2028-02-28T00:00', 'UTC').add(1, 'day').format('YYYY-MM-DD')).toBe(
            '2028-02-29',
        );
        const ancient = new Date(0);
        ancient.setUTCFullYear(50, 5, 15);
        expect(dateTime(ancient, 'UTC').format('YYYY-MM-DD')).toBe('0050-06-15');
        expect(dateTime('0050-06-15', 'UTC').valueOf()).toBe(ancient.getTime());
    });
});
