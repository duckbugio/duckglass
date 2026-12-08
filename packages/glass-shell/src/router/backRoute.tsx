import {type ReactNode, createContext, useContext, useMemo} from 'react';
import {
    UNSAFE_DataRouterContext as DataRouterContext,
    type Location,
    UNSAFE_LocationContext as LocationContext,
    UNSAFE_NavigationContext as NavigationContext,
    NavigationType,
    UNSAFE_RouteContext as RouteContext,
    type RouteObject,
    parsePath,
    useLocation,
} from 'react-router';

/** The app's routes and how to render one of them away from the live URL (Back underlay). */
export type BackRoute = {
    renderRoute: () => ReactNode;
    routes: RouteObject[];
};

export const BackRouteContext = createContext<BackRoute | null>(null);

const ignore = () => undefined;
const passiveRoute = {outlet: null, matches: [], isDataRoute: false};

/** The covered route can read its own URL, but its mount effects cannot navigate the live app. */
export function BackRouteLocation({href, children}: {href: string; children: ReactNode}) {
    const navigation = useContext(NavigationContext);
    const current = useLocation();
    const passiveNavigation = useMemo(
        () => ({
            ...navigation,
            navigator: {...navigation.navigator, go: ignore, push: ignore, replace: ignore},
        }),
        [navigation],
    );
    const {pathname = '/', search = '', hash = ''} = parsePath(href);
    const location: Location = {pathname, search, hash, key: current.key, state: null};
    return (
        <DataRouterContext value={null}>
            <NavigationContext value={passiveNavigation}>
                <LocationContext value={{location, navigationType: NavigationType.Pop}}>
                    <RouteContext value={passiveRoute}>{children}</RouteContext>
                </LocationContext>
            </NavigationContext>
        </DataRouterContext>
    );
}
