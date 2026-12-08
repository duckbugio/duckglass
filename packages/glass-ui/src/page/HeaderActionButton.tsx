import type {MobileHeaderAction} from '../layout/headerActionContext';
import {IconButton} from '../core/Button';
import {DropdownMenu, Icon} from '../core';
import {Plus} from '../lib/icons';

export function HeaderActionButton({
    action,
    className,
}: {
    action: MobileHeaderAction;
    className?: string;
}) {
    if (action.menuItems) {
        return (
            <DropdownMenu
                items={action.menuItems}
                presentation="actions"
                nativeTrigger={{
                    label: action.label,
                    symbol: action.nativeSymbol ?? 'plus',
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
                        <Icon data={action.icon ?? Plus} size={20} />
                    </IconButton>
                )}
            />
        );
    }
    return (
        <IconButton
            native={action.nativeSymbol ?? 'plus'}
            className={className}
            aria-label={action.label}
            disabled={action.disabled}
            onClick={action.onClick}
        >
            <Icon data={action.icon ?? Plus} size={20} />
        </IconButton>
    );
}
