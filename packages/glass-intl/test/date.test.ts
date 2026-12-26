import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import {
    addDays,
    clockTime,
    dayStart,
    formatDate,
    formatDateTime,
    formatRange,
    humanDateTime,
    relativeTime,
    startOfDay,
} from '../src/date.js';
import {createIntl, intl} from '../src/index.js';
import {getTimeZone, setTimeZone} from '../src/timezone.js';

const original = getTimeZone();
createIntl({languages: ['en', 'ru'], locales: {en: 'en-US', ru: 'ru-RU'}});
intl.register('en', {});
intl.register('ru', {});

describe('humanDateTime', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-11-29T15:00:00Z'));
        setTimeZone('UTC');
        intl.setLanguage('en');
    });
    afterEach(() => {
        vi.useRealTimers();
        setTimeZone(original);
    });

    it('keeps the clock of a row in the 24-hour form', () => {
        expect(clockTime('2026-11-29T18:05:00Z')).toBe('18:05');
        expect(humanDateTime('2026-11-29T09:02:00Z', {relativeMinutes: false})).toContain('09:02');
    });

    it('shortens an older day for the corner of a row and drops the current year', () => {
        const compact = humanDateTime('2026-11-26T17:27:00Z', {compact: true});
        expect(compact).toBe('Nov 26');
        expect(compact).not.toContain('2026');
        expect(compact).not.toMatch(/AM|PM/);
        expect(compact.length).toBeLessThan(humanDateTime('2026-11-26T17:27:00Z').length);
    });

    it('uses one hour cycle in every form of a moment', () => {
        const long = humanDateTime('2026-11-26T17:27:00Z');
        expect(long).toContain('17:27');
        expect(long).not.toMatch(/AM|PM/);
        expect(formatDateTime('2026-11-26T09:05:00Z')).not.toMatch(/AM|PM/);
        expect(
            formatDateTime('2026-11-26T17:05:00Z', 'en-US', {hour: 'numeric', hour12: true}),
        ).toMatch(/PM/);
    });

    it('names the year of a compact date from another year', () => {
        expect(humanDateTime('2025-03-04T08:15:00Z', {compact: true})).toContain('2025');
    });

    it('leaves today and yesterday as they are in the compact form', () => {
        const options = {relativeMinutes: false};
        expect(humanDateTime('2026-11-29T10:00:00Z', {...options, compact: true})).toBe('10:00');
        expect(humanDateTime('2026-11-28T10:00:00Z', {compact: true})).toBe('yesterday');
        expect(humanDateTime('2025-11-28T10:00:00Z', {compact: true})).toContain('2025');
    });

    it('says the year only when it is not the current one', () => {
        expect(humanDateTime('2026-11-20T09:00:00Z')).toBe('November 20 at 09:00');
        expect(humanDateTime('2025-11-20T09:00:00Z')).toContain('2025');
    });

    it('says just now, minutes ago, today and yesterday in the app language', () => {
        expect(humanDateTime(Date.parse('2026-11-29T14:59:30Z'))).toBe('just now');
        expect(humanDateTime(new Date('2026-11-29T14:43:00Z'))).toBe('17 min ago');
        expect(humanDateTime('2026-11-29T09:02:00Z')).toBe('today at 09:02');
        expect(humanDateTime('2026-11-28T23:59:00Z')).toBe('yesterday at 23:59');
        intl.setLanguage('ru');
        expect(humanDateTime('2026-11-28T23:59:00Z')).toBe('вчера в 23:59');
        intl.register('ru', {'glass.datetime.yesterdayAt': 'вчера, {{time}}'});
        expect(humanDateTime('2026-11-28T23:59:00Z')).toBe('вчера, 23:59');
    });

    it('decides today and yesterday on the wall clock of the display zone', () => {
        // 15:00 UTC is already 20:45 in Kathmandu; 18:20 UTC is the next day there.
        setTimeZone('Asia/Kathmandu');
        expect(humanDateTime('2026-11-29T18:20:00Z', {relativeMinutes: false})).toBe(
            'November 30 at 00:05',
        );
        expect(humanDateTime('2026-11-28T18:20:00Z')).toBe('today at 00:05');
        setTimeZone('America/New_York');
        expect(humanDateTime('2026-11-29T04:00:00Z')).toBe('yesterday at 23:00');
    });
});

describe('formatting in the display zone', () => {
    afterEach(() => setTimeZone(original));

    it('formats dates and date-times, and rejects invalid input', () => {
        setTimeZone('Asia/Kathmandu');
        expect(formatDate('2026-09-05T20:00:00Z', 'en-GB')).toBe('6 September 2026');
        expect(formatDateTime(Date.parse('2026-09-05T20:00:00Z'), 'en-GB')).toBe(
            '6 September 2026 at 01:45',
        );
        expect(formatDate(0, 'en-GB', {month: 'short', showTime: true})).toBe('1 Jan 1970, 05:30');
        expect(() => formatDate('not a date')).toThrow('Invalid date');
    });

    it('formats a range in one label', () => {
        setTimeZone('UTC');
        expect(formatRange('2026-03-03', '2026-03-05', 'en-US')).toMatch(/^Mar 3\s–\s5, 2026$/);
    });

    it('describes a moment relative to now in the largest whole unit', () => {
        const now = Date.parse('2026-11-29T15:00:00Z');
        expect(relativeTime(now - 5 * 60_000, {now, locale: 'en'})).toBe('5 minutes ago');
        expect(relativeTime(now + 3 * 86_400_000, {now, locale: 'en'})).toBe('in 3 days');
        expect(relativeTime(now - 86_400_000, {now, locale: 'en'})).toBe('yesterday');
        expect(relativeTime(now, {now, locale: 'en'})).toBe('now');
    });

    it('counts calendar days in the display zone from a day on', () => {
        setTimeZone('UTC');
        const now = Date.parse('2026-11-29T01:00:00Z');
        // 47 hours back is the 27th: the day before yesterday, not "yesterday".
        expect(relativeTime(now - 47 * 3_600_000, {now, locale: 'en'})).toBe('2 days ago');
        expect(relativeTime(now - 25 * 3_600_000, {now, locale: 'en'})).toBe('yesterday');
        expect(relativeTime(now - 20 * 3_600_000, {now, locale: 'en'})).toBe('20 hours ago');
        expect(relativeTime(now + 30 * 3_600_000, {now, locale: 'en'})).toBe('tomorrow');
        expect(relativeTime(now - 8 * 86_400_000, {now, locale: 'en'})).toBe('last week');
        setTimeZone('Asia/Tokyo');
        // 10:00 in Tokyo on the 29th; 47 hours back is 11:00 on the 27th.
        expect(relativeTime(now - 47 * 3_600_000, {now, locale: 'en'})).toBe('2 days ago');
        setTimeZone(original);
    });

    it('takes the start of a day and adds calendar days across DST', () => {
        const zone = 'America/New_York';
        const march = Date.parse('2026-03-08T16:00:00Z');
        expect(startOfDay(march, zone)).toBe(Date.parse('2026-03-08T05:00:00Z'));
        expect(addDays(startOfDay(march, zone), 1, zone) - startOfDay(march, zone)).toBe(
            23 * 3_600_000,
        );
        const november = Date.parse('2026-11-01T16:00:00Z');
        expect(addDays(startOfDay(november, zone), 1, zone) - startOfDay(november, zone)).toBe(
            25 * 3_600_000,
        );
        expect(addDays(Date.parse('2026-03-07T12:30:00Z'), 1, zone)).toBe(
            Date.parse('2026-03-08T11:30:00Z'),
        );
    });
});

describe('dayStart', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-03-07T23:30:00-05:00'));
        setTimeZone('America/New_York');
    });
    afterEach(() => {
        vi.useRealTimers();
        setTimeZone(original);
    });

    it('announces only a new day or zone, from one timer', () => {
        const listener = vi.fn();
        const stop = dayStart.subscribe(listener);
        expect(dayStart.getSnapshot()).toBe(Date.parse('2026-03-07T05:00:00Z'));
        vi.advanceTimersByTime(10 * 60_000);
        expect(listener).not.toHaveBeenCalled();
        vi.advanceTimersByTime(25 * 60_000);
        expect(listener).toHaveBeenCalledTimes(1);
        expect(dayStart.getSnapshot()).toBe(Date.parse('2026-03-08T05:00:00Z'));
        setTimeZone('Asia/Tokyo');
        expect(listener).toHaveBeenCalledTimes(2);
        expect(dayStart.getSnapshot()).toBe(Date.parse('2026-03-07T15:00:00Z'));
        stop();
        expect(vi.getTimerCount()).toBe(0);
    });
});
