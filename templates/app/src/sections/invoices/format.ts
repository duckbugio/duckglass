import {formatNumber} from '@duckbugio/glass-intl/number';

/** An amount in its currency, in whole units, in the interface's locale: `$1,240`, `1 240 $`. */
export const formatAmount = (amount: number, currency: string): string =>
    formatNumber(amount, undefined, {
        style: 'currency',
        currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    });
