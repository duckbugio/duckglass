import {Text as GravityText, Tooltip} from '../../core';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';

type MetaInlineProps = {
    label: string;
    value: React.ReactNode;
};

/** One meta "label: value" for a compact string (inline). */
export function MetaInline({label, value}: MetaInlineProps) {
    return (
        <Tooltip content={value} openDelay={TOOLTIP_OPEN_DELAY}>
            <GravityText variant="body-2" color="secondary">
                <span style={{opacity: 0.85}}>{label}:</span>{' '}
                <span style={{color: 'var(--dg-text-primary)'}}>{value}</span>
            </GravityText>
        </Tooltip>
    );
}
