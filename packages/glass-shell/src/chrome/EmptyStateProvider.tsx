import {EmptyStateIconContext} from '@duckbugio/glass-ui';
import type {ReactNode} from 'react';
import {useScreen} from '../app/context';
import {NavIcon} from './NavIcon';

/** An empty state shows the icon of the section it stands in. */
export const EmptyStateProvider = ({children}: {children: ReactNode}) => {
    const {section} = useScreen();
    return (
        <EmptyStateIconContext value={section ? <NavIcon item={section} size={48} /> : null}>
            {children}
        </EmptyStateIconContext>
    );
};
