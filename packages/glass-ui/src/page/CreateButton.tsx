import type {ComponentProps} from 'react';
import {Button, IconButton} from '../core/Button';
import {
    HeaderToolbarAction,
    useMobileToolbarScope,
    useSideBarToolbarTarget,
} from '../layout/toolbarContext';

export type CreateButtonProps = Omit<ComponentProps<typeof Button>, 'children'> & {
    label: string;
    /** Register in the phone header (default) instead of rendering in place. */
    mobileHeader?: boolean;
};

export function CreateButton({label, className, mobileHeader = true, ...props}: CreateButtonProps) {
    const toolbar = useMobileToolbarScope();
    const sideBar = useSideBarToolbarTarget();
    const mobile = toolbar || (mobileHeader && sideBar !== null);
    const Control = mobile ? IconButton : Button;
    const control = (
        <Control
            native
            icon="plus"
            tone={mobile ? 'secondary' : 'primary'}
            size={mobile ? 'lg' : 'md'}
            {...props}
            data-create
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
