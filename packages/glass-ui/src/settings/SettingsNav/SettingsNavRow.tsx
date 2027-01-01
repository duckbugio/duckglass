import type {FC, MouseEvent as ReactMouseEvent, ReactNode} from 'react';

import {useSettingsMenuPresentation} from '../../lib/settingsMenuPresentation';
import {Icon} from '../../core';
import type {IconSource} from '../../lib/icons';
import {SettingsRow, type SettingsRowProps} from '../SettingsHub';
import {SideMenuButton} from '../../components/SideMenuButton';

export type SettingsNavRowProps = {
    active: boolean;
    onClick?: (event: ReactMouseEvent) => void;
    /** The section's icon: at the row's size on a phone, small in the desktop's side menu. */
    icon?: IconSource;
    /** The tile behind the icon on a phone (`SettingsRow iconTone`). */
    iconTone?: SettingsRowProps['iconTone'];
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
    icon,
    iconTone,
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
                icon={icon}
                iconTone={iconTone}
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
            left={
                icon ? (
                    <>
                        <Icon data={icon} size={16} />
                        {left}
                    </>
                ) : (
                    left
                )
            }
            right={right}
            disabled={disabled}
            destructive={destructive}
            href={href}
            newTab={newTab}
        />
    );
};
