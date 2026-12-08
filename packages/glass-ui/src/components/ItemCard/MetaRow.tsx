import {Flex, Text as KitText, Tooltip} from '../../core';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';

type MetaRowProps = {
    label: string;
    value: React.ReactNode;
};

export function MetaRow({label, value}: MetaRowProps) {
    return (
        <Flex gap={1} alignItems="baseline" style={{marginBottom: 4}}>
            <KitText variant="body-2" color="secondary" style={{minWidth: 0}}>
                {label}:
            </KitText>
            <Tooltip content={value} openDelay={TOOLTIP_OPEN_DELAY}>
                <KitText variant="body-2" color="primary">
                    {value}
                </KitText>
            </Tooltip>
        </Flex>
    );
}
