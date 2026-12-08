import type {MobileHeaderAction} from '../layout/headerActionContext';
import {IconButton} from '../core/Button';
import {DropdownMenu, Icon} from '../core';
import {Plus, glassIconOf} from '../lib/icons';

/** Draws a registered header action; the native control takes the SF Symbol of its icon. */
export function HeaderActionButton({
    action,
    className,
}: {
    action: MobileHeaderAction;
    className?: string;
}) {
    const icon = action.icon ?? Plus;
    const own = glassIconOf(icon);
    const glassIcon = own?.symbol ? own : Plus.glassIcon;
    if (action.menuItems) {
        return (
            <DropdownMenu
                items={action.menuItems}
                presentation="actions"
                nativeTrigger={{
                    label: action.label,
                    icon: glassIcon,
                    disabled: action.disabled,
                }}
                renderSwitcher={(props) => (
                    <IconButton
                        {...props}
                        className={className}
                        aria-label={action.label}
                        aria-haspopup="menu"
                        disabled={action.disabled}
                    >
                        <Icon data={icon} size={20} />
                    </IconButton>
                )}
            />
        );
    }
    return (
        <IconButton
            native={glassIcon}
            className={className}
            aria-label={action.label}
            disabled={action.disabled}
            onClick={action.onClick}
        >
            <Icon data={icon} size={20} />
        </IconButton>
    );
}
