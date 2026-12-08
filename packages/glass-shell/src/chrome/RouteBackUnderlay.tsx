import {
    BackUnderlay,
    MobileHeaderProviders,
    useActiveMobileHeaderSlot,
} from '@duckbug/glass-ui/internal';
import {nativeGlassScope} from '@duckbug/glass-ui/page';
import {type CSSProperties, type ReactNode, useContext} from 'react';
import {parsePath, useLocation} from 'react-router';
import {useScreen} from '../app/context';
import {BackRouteContext, BackRouteLocation} from '../router/backRoute';
import {EmptyStateProvider} from './EmptyStateProvider';
import {MobileChrome} from './MobileChrome';
import {ShellNativeGlassScope} from './nativeScope';

/**
 * The parent screen drawn under the current one: the Back swipe uncovers it, with its own
 * chrome, as the real page it pops to. Only the href the screen's Back goes to is rendered.
 */
export function RouteBackUnderlay({href}: {href: string}) {
    const backRoute = useContext(BackRouteContext);
    const location = useLocation();
    const target = parsePath(href);
    const destination = nativeGlassScope(target);
    // A page's registered Back can lag its URL by a commit; never preview the live screen.
    if (!backRoute || destination === nativeGlassScope(location)) return null;
    return (
        <BackUnderlay key={destination}>
            <BackRouteLocation href={href}>
                <EmptyStateProvider>
                    <ShellNativeGlassScope>
                        <MobileHeaderProviders>
                            <BackScreen>{backRoute.renderRoute()}</BackScreen>
                        </MobileHeaderProviders>
                    </ShellNativeGlassScope>
                </EmptyStateProvider>
            </BackRouteLocation>
        </BackUnderlay>
    );
}

function BackScreen({children}: {children: ReactNode}) {
    const screen = useScreen();
    const slot = useActiveMobileHeaderSlot();
    return (
        <div
            className="dg-app-shell dg-app-shell--mobile dg-mobile-shell dg-route-back-screen"
            style={
                {
                    '--dg-mobile-header-slot-height': `${slot?.height ? slot.height + 10 : 0}px`,
                } as CSSProperties
            }
            data-native-glass-layout-root
        >
            <MobileChrome passive />
            <div
                className={`dg-app-shell__content${screen.root ? '' : ' dg-app-shell__content--scroll'}`}
            >
                {children}
            </div>
        </div>
    );
}
