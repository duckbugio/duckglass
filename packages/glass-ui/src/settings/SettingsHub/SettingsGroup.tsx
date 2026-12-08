import type {FC, ReactNode} from 'react';

type Props = {
    /** Section subtitle (caps), as in iOS Settings. */
    title?: ReactNode;
    children: ReactNode;
    hint?: ReactNode;
};

export const SettingsGroup: FC<Props> = ({title, hint, children}) => {
    return (
        <div className="dg-settings-group">
            {title ? <div className="dg-settings-group__header">{title}</div> : null}
            <div className="dg-settings-group__card">{children}</div>
            {hint ? <p className="dg-settings-group__hint">{hint}</p> : null}
        </div>
    );
};
