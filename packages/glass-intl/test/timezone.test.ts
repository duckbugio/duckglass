import {afterEach, describe, expect, it} from 'vitest';

import {dateFormatter, dateTime, startOfDay} from '../src/date.js';
import {createIntl, getLocale} from '../src/index.js';
import {
    getTimeZone,
    guessTimeZone,
    isValidTimeZone,
    listTimeZones,
    setTimeZone,
    subscribeTimeZone,
    zoneOffset,
} from '../src/timezone.js';

const original = getTimeZone();
afterEach(() => setTimeZone(original));

it('runs under the time zone of its project', () => {
    // ICU may report an alias (Asia/Katmandu); compare offsets rather than names.
    const now = Date.now();
    const zone = guessTimeZone() ?? '';
    expect(zoneOffset(now, zone)).toBe(zoneOffset(now, process.env.TZ ?? ''));
    expect(zoneOffset(now, zone)).toBe(0 - new Date(now).getTimezoneOffset());
    expect(getTimeZone()).toBe(zone);
});

describe('display time zone', () => {
    it.each([
        ['Europe/Moscow', '2026-09-06T01:00:00Z', '2026-09-05T21:00:00Z'],
        ['Asia/Kolkata', '2026-09-06T01:00:00Z', '2026-09-05T18:30:00Z'],
        ['Asia/Kathmandu', '2026-09-06T01:00:00Z', '2026-09-05T18:15:00Z'],
        ['America/New_York', '2026-03-08T16:00:00Z', '2026-03-08T05:00:00Z'],
        ['America/New_York', '2026-11-01T16:00:00Z', '2026-11-01T04:00:00Z'],
    ])('uses the correct day boundary in %s at %s', (zone, now, midnight) => {
        expect(startOfDay(Date.parse(now), zone)).toBe(Date.parse(midnight));
    });

    it('reuses date formatters without retaining a previous zone', () => {
        setTimeZone('UTC');
        const options = {hour: '2-digit', minute: '2-digit'} as const;
        const utc = dateFormatter('en-GB', options);
        expect(dateFormatter('en-GB', {...options})).toBe(utc);
        setTimeZone('Asia/Kathmandu');
        const local = dateFormatter('en-GB', options);
        expect(local).not.toBe(utc);
        expect(local.format(new Date('2026-09-23T00:00:00Z'))).toBe('05:45');
    });

    it('uses the selected zone for formatting and wall-time input', () => {
        setTimeZone('Asia/Kathmandu');
        expect(dateTime('2026-09-06T09:00').toISOString()).toBe('2026-09-06T03:15:00.000Z');
        expect(
            dateFormatter('en-GB', {hour: '2-digit', minute: '2-digit'}).format(
                new Date('2026-09-06T03:15:00Z'),
            ),
        ).toBe('09:00');
    });

    it('selects UTC for an unknown zone and notifies only on a change', () => {
        setTimeZone('UTC');
        const changes: string[] = [];
        const stop = subscribeTimeZone(() => changes.push(getTimeZone()));
        setTimeZone('Mars/Olympus');
        setTimeZone('Europe/Berlin');
        setTimeZone('Europe/Berlin');
        setTimeZone(null);
        stop();
        setTimeZone('Asia/Tokyo');
        expect(changes).toEqual(['Europe/Berlin', 'UTC']);
    });

    it('formats in the app language rather than the language of the system', () => {
        createIntl({languages: ['ru'], locales: {ru: 'ru-RU'}});
        expect(dateFormatter().resolvedOptions().locale).toBe(getLocale());
        expect(getLocale()).toBe('ru-RU');
    });
});

it.each([
    ['2026-03-08', 23],
    ['2026-11-01', 25],
])('keeps the next midnight correct across DST on %s', (day, hours) => {
    const start = dateTime(day, 'America/New_York');
    expect(start.add(1, 'day').valueOf() - start.valueOf()).toBe(hours * 3_600_000);
});

it('validates, lists and measures zones', () => {
    expect(isValidTimeZone('Europe/Berlin')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
    const zones = listTimeZones();
    expect(zones).toContain('UTC');
    expect(zones).toContain('Europe/Berlin');
    expect(new Set(zones).size).toBe(zones.length);
    expect(zoneOffset(Date.parse('2026-01-15T12:00:00Z'), 'Asia/Kathmandu')).toBe(345);
    expect(zoneOffset(Date.parse('2026-01-15T12:00:00Z'), 'America/New_York')).toBe(-300);
    expect(zoneOffset(Date.parse('2026-07-15T12:00:00Z'), 'America/New_York')).toBe(-240);
    expect(zoneOffset(Date.parse('2026-07-15T12:00:00Z'), 'UTC')).toBe(0);
});
