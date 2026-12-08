import {expect, it} from 'vitest';

import {formatCompactCount, formatNumber} from '../src/number.js';

it('groups digits in the given locale and keeps two fraction digits', () => {
    expect(formatNumber(1234.567, 'en-US')).toBe('1,234.57');
    expect(formatNumber('1055', 'ru-RU').replace(/\s/g, ' ')).toBe('1 055');
    expect(formatNumber(2, 'en-US')).toBe('2');
    expect(() => formatNumber('abc', 'en-US')).toThrow('Invalid number');
});

it('defaults to the locale of the app language', async () => {
    const {createIntl} = await import('../src/index.js');
    const intl = createIntl({languages: ['de', 'en'], locales: {de: 'de-DE'}});
    intl.register('de', {});
    intl.setLanguage('de');
    expect(formatNumber(1234.5)).toBe('1.234,5');
    intl.register('en', {});
    intl.setLanguage('en');
});

it('shortens dense counters', () => {
    expect(formatCompactCount(950)).toBe('950');
    expect(formatCompactCount(1_000)).toBe('1k');
    expect(formatCompactCount(1_250)).toBe('1.3k');
    expect(formatCompactCount(35_400)).toBe('35k');
    expect(formatCompactCount(999_499)).toBe('999k');
    expect(formatCompactCount(999_500)).toBe('1m');
    expect(formatCompactCount(35_000_000)).toBe('35m');
    expect(formatCompactCount(2_000_000_000)).toBe('2b');
});
