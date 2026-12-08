import type {FC, ReactNode} from 'react';

import {Divider, Flex} from '../../core';

import {useSettingsMenuPresentation} from '../../lib/settingsMenuPresentation';
import {SettingsGroup} from '../SettingsHub';

type Props = {
    children: ReactNode;
    /** The section header is only in the mobile hub (iOS style). */
    hubSectionTitle?: ReactNode;
    /** In normal mode - the separator after the block (as now on the menu). */
    trailingDivider?: boolean;
};

export const SettingsNavGroup: FC<Props> = ({
    children,
    hubSectionTitle,
    trailingDivider = true,
}) => {
    const presentation = useSettingsMenuPresentation();

    if (presentation === 'mobileHub') {
        return <SettingsGroup title={hubSectionTitle}>{children}</SettingsGroup>;
    }

    return (
        <Flex className="dg-settings-nav-group" direction="column" gap={2}>
            {children}
            {trailingDivider ? <Divider /> : null}
        </Flex>
    );
};
