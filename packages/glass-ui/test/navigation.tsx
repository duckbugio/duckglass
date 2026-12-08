import {type ReactNode, createContext, useContext, useMemo, useState} from 'react';
import {vi} from 'vitest';
import {NavigationProvider, createNavigation} from '../src/navigation/NavigationContext';

/** A router stand-in for tests: navigation updates the location shown by `<Location />`. */
export function MemoryNavigation({
    initial = '/',
    children,
}: {
    initial?: string;
    children: (location: string) => ReactNode;
}) {
    const [location, setLocation] = useState(initial);
    const navigation = useMemo(() => createNavigation((href) => setLocation(href)), []);
    return <NavigationProvider value={navigation}>{children(location)}</NavigationProvider>;
}

const LocationContext = createContext('/');

/** Links opened outside the view (`Navigation.open`) under `TestRouter`. */
export const openedOutside = vi.fn<(href: string) => void>();

/** `MemoryRouter` for kit tests: in-place navigation updates `useTestLocation()`. */
export function TestRouter({initial = '/', children}: {initial?: string; children: ReactNode}) {
    const [location, setLocation] = useState(initial);
    const navigation = useMemo(
        () => createNavigation((href) => setLocation(href), openedOutside),
        [],
    );
    return (
        <NavigationProvider value={navigation}>
            <LocationContext value={location}>{children}</LocationContext>
        </NavigationProvider>
    );
}

export const useTestLocation = () => ({pathname: useContext(LocationContext)});
