import {formatNumber} from '@duckbug/glass-intl/number';

/** An amount in the workspace's currency, in the interface's locale. */
export const formatAmount = (amount: number): string =>
    `$${formatNumber(amount, undefined, {maximumFractionDigits: 0})}`;
