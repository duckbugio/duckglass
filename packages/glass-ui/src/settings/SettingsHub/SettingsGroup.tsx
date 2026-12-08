import type {FC, ReactNode} from 'react';

export type SettingsGroupProps = {
    /** The group's name, in sentence case like every heading. */
    title?: ReactNode;
    children: ReactNode;
    hint?: ReactNode;
};

export const SettingsGroup: FC<SettingsGroupProps> = ({title, hint, children}) => {
    return (
        <div className="dg-settings-group">
            {title ? <div className="dg-settings-group__header">{title}</div> : null}
            <div className="dg-settings-group__card">{children}</div>
            {hint ? <p className="dg-settings-group__hint">{hint}</p> : null}
        </div>
    );
};
