import {useScreen} from '../app/context';
import {
    BackUnderlay,
    MobileHeaderProviders,
    useActiveMobileHeaderSlot,
} from '@duckbugio/glass-ui/internal';
import {nativeGlassScope} from '@duckbugio/glass-ui/page';
import {type CSSProperties, type ReactNode, useContext} from 'react';
import {parsePath, useLocation, useNavigationType} from 'react-router';
import {enterOverBackUnderlay} from '../gestures/useInteractiveMobileBack';
import {BackRouteContext, BackRouteLocation} from '../router/backRoute';
import {EmptyStateProvider} from './EmptyStateProvider';
import {MobileChrome} from './MobileChrome';
import {ShellNativeGlassScope} from './nativeScope';
import {useScrollBehind} from './restoreScroll';

/**
 * The parent screen drawn under the current one: the Back swipe uncovers it, with its own
 * chrome, as the real page it pops to. Only the href the screen's Back goes to is rendered.
 * A screen just pushed over it slides in from the trailing edge, as a navigation push does.
 */
export function RouteBackUnderlay({href}: {href: string}) {
    const backRoute = useContext(BackRouteContext);
    const location = useLocation();
    const pushed = useNavigationType() === 'PUSH';
    const target = parsePath(href);
    const destination = nativeGlassScope(target);
    // A page's registered Back can lag its URL by a commit; never preview the live screen.
    if (!backRoute || destination === nativeGlassScope(location)) return null;
    return (
        <BackUnderlay key={destination} onEnter={pushed ? enterOverBackUnderlay : undefined}>
            <BackRouteLocation href={href}>
                <EmptyStateProvider>
                    <ShellNativeGlassScope>
                        <MobileHeaderProviders>
                            <BackScreen href={href}>{backRoute.renderRoute()}</BackScreen>
                        </MobileHeaderProviders>
                    </ShellNativeGlassScope>
                </EmptyStateProvider>
            </BackRouteLocation>
        </BackUnderlay>
    );
}

function BackScreen({href, children}: {href: string; children: ReactNode}) {
    const content = useScrollBehind(href);
    const slot = useActiveMobileHeaderSlot();
    const immersive = useScreen().layout === 'immersive' ? ' dg-app-shell--immersive' : '';
    return (
        <div
            className={`dg-app-shell dg-app-shell--mobile dg-mobile-shell dg-route-back-screen${immersive}`}
            style={
                {
                    '--dg-mobile-header-slot-height': `${slot?.height ? slot.height + 10 : 0}px`,
                } as CSSProperties
            }
            data-native-glass-layout-root
        >
            <MobileChrome passive />
            <div ref={content} className="dg-app-shell__content">
                {children}
            </div>
        </div>
    );
}
