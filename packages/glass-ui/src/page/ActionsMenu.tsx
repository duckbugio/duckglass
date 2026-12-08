import type {ComponentProps, ReactNode} from 'react';
import {DropdownMenu} from '../core';
import {IconButton} from '../core/Button';
import {HeaderToolbarAction} from '../layout/toolbarContext';

export function ActionsMenu({
    label,
    items,
    icon = 'more',
    iconContent,
    nativeSymbol,
    mobileHeader = true,
    className,
}: {
    label: string;
    items: ComponentProps<typeof DropdownMenu>['items'];
    icon?: 'more' | 'plus';
    iconContent?: ReactNode;
    nativeSymbol?: string;
    mobileHeader?: boolean;
    className?: string;
}) {
    const menu = (
        <DropdownMenu
            items={items}
            nativeTrigger={{
                label,
                symbol: nativeSymbol ?? (icon === 'plus' ? 'plus' : 'ellipsis'),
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
                    data-workspace-create={icon === 'plus' || undefined}
                    aria-label={label}
                    aria-haspopup="menu"
                />
            )}
        />
    );
    return mobileHeader ? (
        <HeaderToolbarAction slot={icon === 'plus' ? 'create' : 'actions'}>
            {menu}
        </HeaderToolbarAction>
    ) : (
        menu
    );
}
