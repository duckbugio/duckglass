import {describe, expect, it} from 'vitest';

import {getDateTimeFormatter} from '../src/date.js';
import {getPluralRules} from '../src/index.js';
import {getNumberFormatter} from '../src/number.js';

describe('shared Intl formatter reuse', () => {
    it('reuses equivalent settings without mixing locale, timezone or currency', () => {
        const utc = getDateTimeFormatter('en', {timeZone: 'UTC', day: 'numeric'});
        expect(getDateTimeFormatter('en', {timeZone: 'UTC', day: 'numeric'})).toBe(utc);
        const instant = new Date('2026-10-14T23:30:00Z');
        expect(utc.format(instant)).toBe('14');
        expect(
            getDateTimeFormatter('en', {timeZone: 'Asia/Tokyo', day: 'numeric'}).format(instant),
        ).toBe('15');
        const usd = getNumberFormatter('en', {style: 'currency', currency: 'USD'});
        expect(getNumberFormatter('en', {style: 'currency', currency: 'USD'})).toBe(usd);
        expect(getNumberFormatter('de', {style: 'currency', currency: 'EUR'}).format(12.5)).toBe(
            new Intl.NumberFormat('de', {style: 'currency', currency: 'EUR'}).format(12.5),
        );
        expect(getPluralRules('ru').select(2)).toBe('few');
        expect(getPluralRules('en').select(2)).toBe('other');
    });

    it('bounds retained date formatters when settings vary', () => {
        const first = getDateTimeFormatter('en-GB', {timeZone: 'UTC', year: '2-digit'});
        for (const timeZone of Intl.supportedValuesOf('timeZone').slice(0, 70)) {
            getDateTimeFormatter('en-GB', {timeZone, year: '2-digit'});
        }
        const next = getDateTimeFormatter('en-GB', {timeZone: 'UTC', year: '2-digit'});
        expect(next).not.toBe(first);
        expect(next.format(0)).toBe(first.format(0));
    });
});
