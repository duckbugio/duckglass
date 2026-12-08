import type {ReactElement, ReactNode} from 'react';
import {createContext, useContext} from 'react';

export type SettingsMenuPresentation = 'default' | 'mobileHub';

const SettingsMenuPresentationContext = createContext<SettingsMenuPresentation>('default');

export function SettingsMenuPresentationProvider({
    value,
    children,
}: {
    value: SettingsMenuPresentation;
    children: ReactNode;
}): ReactElement {
    return (
        <SettingsMenuPresentationContext.Provider value={value}>
            {children}
        </SettingsMenuPresentationContext.Provider>
    );
}

export function useSettingsMenuPresentation(): SettingsMenuPresentation {
    return useContext(SettingsMenuPresentationContext);
}
