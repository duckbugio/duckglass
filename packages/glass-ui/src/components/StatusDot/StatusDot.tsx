import type {FC} from 'react';
import {Tooltip} from '../../core';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {t as tt} from '../../intl';

type StatusDotProps = {
    connected: boolean;
    size?: number;
};

export const StatusDot: FC<StatusDotProps> = ({connected, size = 8}) => {
    const color = connected ? 'var(--dg-text-positive, #00c853)' : 'var(--dg-text-danger, #ff3333)';

    return (
        <span
            aria-label={connected ? tt('status.connected') : tt('status.notConnected')}
            style={{
                width: size,
                height: size,
                borderRadius: '50%',
                backgroundColor: color,
                display: 'inline-block',
                boxShadow: '0 0 0 2px var(--dg-base-background, transparent)',
            }}
        />
    );
};

const INDICATOR_SIZE = 10;

/** The indicator is on/off for cards in the admin (green/gray circle to the left of the name). */
export const EnabledIndicator: FC<{enabled: boolean}> = ({enabled}) => {
    const label = enabled ? tt('common.active') : tt('common.inactive');
    const dot = (
        <span
            role="status"
            aria-label={label}
            style={{
                display: 'block',
                width: INDICATOR_SIZE,
                height: INDICATOR_SIZE,
                borderRadius: '50%',
                backgroundColor: enabled ? '#22c55e' : '#94a3b8',
            }}
        />
    );
    return (
        <span
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                // Small shift for optical alignment with text
                transform: 'translateY(1px)',
                width: INDICATOR_SIZE,
                height: INDICATOR_SIZE,
            }}
        >
            <Tooltip content={label} openDelay={TOOLTIP_OPEN_DELAY}>
                {dot}
            </Tooltip>
        </span>
    );
};
