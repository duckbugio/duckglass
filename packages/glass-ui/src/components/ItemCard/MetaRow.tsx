import {Flex, Text as GravityText, Tooltip} from '../../core';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';

type MetaRowProps = {
    label: string;
    value: React.ReactNode;
};

export function MetaRow({label, value}: MetaRowProps) {
    return (
        <Flex gap={1} alignItems="baseline" style={{marginBottom: 4}}>
            <GravityText variant="body-2" color="secondary" style={{minWidth: 0}}>
                {label}:
            </GravityText>
            <Tooltip content={value} openDelay={TOOLTIP_OPEN_DELAY}>
                <GravityText variant="body-2" color="primary">
                    {value}
                </GravityText>
            </Tooltip>
        </Flex>
    );
}
