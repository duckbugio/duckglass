import type {FC, MouseEvent as ReactMouseEvent, ReactNode} from 'react';

import {useSettingsMenuPresentation} from '../../lib/settingsMenuPresentation';
import {SettingsRow} from '../SettingsHub';
import {SideMenuButton} from '../../components/SideMenuButton';

export type SettingsNavRowProps = {
    active: boolean;
    onClick?: (event: ReactMouseEvent) => void;
    left: ReactNode;
    right?: ReactNode;
    disabled?: boolean;
    destructive?: boolean;
    showChevron?: boolean;
    /** Section Address: The line becomes a link and opens in a new tab by the Cmd/Ctrl+ click. */
    href?: string;
    newTab?: boolean;
};

export const SettingsNavRow: FC<SettingsNavRowProps> = ({
    active,
    onClick,
    left,
    right,
    disabled,
    destructive,
    showChevron = true,
    href,
    newTab,
}) => {
    const presentation = useSettingsMenuPresentation();

    if (presentation === 'mobileHub') {
        return (
            <SettingsRow
                active={active}
                onClick={onClick}
                left={left}
                right={right}
                disabled={disabled}
                destructive={destructive}
                showChevron={showChevron}
                href={href}
                newTab={newTab}
            />
        );
    }

    return (
        <SideMenuButton
            active={active}
            onClick={onClick}
            left={left}
            right={right}
            disabled={disabled}
            destructive={destructive}
            href={href}
            newTab={newTab}
        />
    );
};
