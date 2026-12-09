import type {GlassIcon} from '@duckbugio/glass-icons';
import type {ComponentProps, ReactNode} from 'react';
import {DropdownMenu} from '../core';
import type {AppIconName} from '../core/AppIcon';
import {IconButton} from '../core/Button';
import {HeaderToolbarAction} from '../layout/toolbarContext';
import {Ellipsis, Plus} from '../lib/icons';

export type ActionsMenuProps = {
    label: string;
    items: ComponentProps<typeof DropdownMenu>['items'];
    /** `more` (default) or `plus`, or any `GlassIcon`; the native control draws its SF Symbol. */
    icon?: Extract<AppIconName, 'more' | 'plus'> | GlassIcon;
    /** Custom web content of the button; the native symbol still comes from `icon`. */
    iconContent?: ReactNode;
    mobileHeader?: boolean;
    className?: string;
};

const triggerIcon = (icon: NonNullable<ActionsMenuProps['icon']>) => {
    if (typeof icon !== 'string') return icon;
    return icon === 'plus' ? Plus : Ellipsis;
};

export function ActionsMenu({
    label,
    items,
    icon = 'more',
    iconContent,
    mobileHeader = true,
    className,
}: ActionsMenuProps) {
    const create = icon === 'plus';
    const menu = (
        <DropdownMenu
            items={items}
            nativeTrigger={{
                label,
                icon: triggerIcon(icon),
            }}
            presentation="actions"
            renderSwitcher={(props) => (
                <IconButton
                    {...props}
                    icon={iconContent ? undefined : icon}
                    iconContent={iconContent}
                    tone="secondary"
                    size="lg"
                    className={`dg-icon-button dg-icon-button--toolbar ${className ?? ''}`}
                    data-create={create || undefined}
                    aria-label={label}
                    aria-haspopup="menu"
                />
            )}
        />
    );
    return mobileHeader ? (
        <HeaderToolbarAction slot={create ? 'create' : 'actions'}>{menu}</HeaderToolbarAction>
    ) : (
        menu
    );
}
