import type {FC, ReactNode} from 'react';

export type SettingsGroupProps = {
    /** The group's name, in sentence case like every heading. */
    title?: ReactNode;
    /** Names a chapter of a page: larger than the label of a form's group. */
    prominent?: boolean;
    /** How many the chapter holds, after its name. */
    count?: number | string;
    /** The chapter's own link at the end of its name's line ("All"). */
    action?: ReactNode;
    children: ReactNode;
    hint?: ReactNode;
};

export const SettingsGroup: FC<SettingsGroupProps> = ({
    title,
    prominent = false,
    count,
    action,
    hint,
    children,
}) => {
    return (
        <div className="dg-settings-group">
            {title ? (
                <div
                    className={`dg-settings-group__header${prominent ? ' dg-settings-group__header_prominent' : ''}`}
                >
                    {count === undefined ? (
                        title
                    ) : (
                        <span>
                            {title}
                            <span className="dg-settings-group__count">{count}</span>
                        </span>
                    )}
                    {action ? <span className="dg-settings-group__action">{action}</span> : null}
                </div>
            ) : null}
            <div className="dg-settings-group__card">{children}</div>
            {hint ? <p className="dg-settings-group__hint">{hint}</p> : null}
        </div>
    );
};
