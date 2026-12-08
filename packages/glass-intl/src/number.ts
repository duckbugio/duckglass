import {getNumberFormatter} from './cache.js';
import {getLocale} from './intl.js';

export {getNumberFormatter} from './cache.js';

/**
 * A number with the locale's grouping and at most two fraction digits by default. Strings are
 * parsed with `parseFloat`; throws on a value that is not a number.
 */
export function formatNumber(
    value: number | string,
    locale: string | string[] = getLocale(),
    options: Intl.NumberFormatOptions = {minimumFractionDigits: 0, maximumFractionDigits: 2},
): string {
    const parsed = typeof value === 'string' ? parseFloat(value) : value;
    if (Number.isNaN(parsed)) throw new Error('Invalid number');
    return getNumberFormatter(locale, options).format(parsed);
}

/**
 * Keeps dense counters readable (`950`, `1.2k`, `35m`, `2b`) without hiding the exact value from
 * the surrounding tooltip or accessible label.
 */
export function formatCompactCount(count: number): string {
    const unit = (value: number, suffix: string) =>
        `${value < 10 ? Math.round(value * 10) / 10 : Math.round(value)}${suffix}`;
    if (count >= 999_500_000) return unit(count / 1_000_000_000, 'b');
    if (count >= 999_500) return unit(count / 1_000_000, 'm');
    if (count >= 1_000) return unit(count / 1_000, 'k');
    return String(count);
}
