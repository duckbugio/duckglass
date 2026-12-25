import type {FC, ReactNode} from 'react';

import './SettingsHub.scss';

/** The groups of one settings page or form in a readable column, a step apart. */
export const SettingsGroups: FC<{
    children: ReactNode;
    /** Inside a section, which owns the width. */
    inline?: boolean;
}> = ({children, inline}) => (
    <div className={`dg-settings-groups${inline ? ' dg-settings-groups--inline' : ''}`}>
        {children}
    </div>
);
