import type {ComponentProps} from 'react';
import {Button, IconButton} from '../core/Button';
import {
    HeaderToolbarAction,
    useMobileToolbarScope,
    useSideBarToolbarTarget,
} from '../layout/toolbarContext';

export function CreateButton({
    label,
    className,
    mobileHeader = true,
    ...props
}: Omit<ComponentProps<typeof Button>, 'children'> & {label: string; mobileHeader?: boolean}) {
    const toolbar = useMobileToolbarScope();
    const sideBar = useSideBarToolbarTarget();
    const mobile = toolbar || (mobileHeader && sideBar !== null);
    const Control = mobile ? IconButton : Button;
    const control = (
        <Control
            native="plus"
            icon="plus"
            tone={mobile ? 'secondary' : 'primary'}
            size={mobile ? 'lg' : 'md'}
            {...props}
            data-workspace-create
            aria-label={label}
            className={mobile ? 'dg-icon-button' : className}
        >
            {mobile ? null : label}
        </Control>
    );
    return mobileHeader ? (
        <HeaderToolbarAction slot="create">{control}</HeaderToolbarAction>
    ) : (
        control
    );
}
