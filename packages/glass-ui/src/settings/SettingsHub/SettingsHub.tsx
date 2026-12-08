import type {FC, ReactNode} from 'react';

import './SettingsHub.scss';

type Props = {
    children: ReactNode;
};

/** List of settings sections on the mobile; header - in the global mobile header. */
export const SettingsHub: FC<Props> = ({children}) => {
    return <div className="dg-settings-hub">{children}</div>;
};
