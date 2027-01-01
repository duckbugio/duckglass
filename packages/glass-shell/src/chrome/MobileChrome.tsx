import {
    useActiveMobileHeaderLead,
    useActiveMobileHeaderPageTitle,
} from '@duckbugio/glass-ui/internal';
import {useEffect} from 'react';
import {createPath, useLocation, useNavigate} from 'react-router';
import {useManifest} from '../app/context';
import {MobileHeader} from './MobileHeader';
import {MobileMenu} from './MobileMenu';
import {MobileNavigation} from './MobileNavigation';
import {RouteBackUnderlay} from './RouteBackUnderlay';
import {isScreenBehind, rememberTab} from './screenStack';
import {useTabScreen, useTabsScope} from './tabs';
import {useMobileMenuMotion} from './useMobileMenuMotion';

/** The header title: the entity a page names (`useHeaderTitle`), else its route's title. */
function useMobileHeaderTitle(routeTitle: string) {
    const entity = useActiveMobileHeaderPageTitle();
    return entity
        ? {title: entity.label, subtitle: entity.subtitle, subtitleIcon: entity.subtitleIcon}
        : {title: routeTitle, subtitle: null};
}

/**
 * The phone's chrome of one screen: navigation bar, dock, drawer and the Back underlay. A
 * `passive` copy draws the previous screen under a Back swipe: no drawer, no gestures.
 */
export const MobileChrome = ({passive = false}: {passive?: boolean}) => {
    const screen = useTabScreen();
    const navigate = useNavigate();
    const location = useLocation();
    const menuGesture = useMobileMenuMotion();
    const {phoneMenu, dock} = useManifest();
    // The "More" page of a fixed dock stands in for the drawer.
    const withMenu = phoneMenu !== false && !dock;
    useEffect(() => {
        if (!passive) menuGesture.finish(false);
        // A navigation closes the drawer.
    }, [location.key, passive]);
    const scope = useTabsScope();
    useEffect(() => {
        if (passive || scope === null || !screen.tabId) return;
        rememberTab(scope, screen.tabId, {href: createPath(location), key: location.key});
    }, [passive, scope, screen.tabId, location]);
    const header = useMobileHeaderTitle(screen.title);
    const lead = useActiveMobileHeaderLead();
    const backHref = screen.backHref;
    const target = lead ? lead.backHref : backHref;
    return (
        <>
            <MobileHeader
                {...header}
                backHref={backHref}
                showBackButton={!screen.root}
                onBack={() => {
                    if (!backHref) return;
                    // A step back keeps the parent as it was left; a deep link opens it anew.
                    if (screen.steps) navigate(-screen.steps);
                    else if (isScreenBehind(backHref)) navigate(-1);
                    else navigate(backHref);
                }}
                passive={passive}
                onOpenMenu={withMenu ? () => menuGesture.finish(true) : undefined}
                menuOpen={menuGesture.open}
                onMenuProgress={menuGesture.progress}
                onMenuFinish={menuGesture.finish}
            />
            {screen.layout === 'immersive' ? null : <MobileNavigation />}
            {!passive && withMenu && (
                <MobileMenu
                    open={menuGesture.present}
                    modal={menuGesture.modal}
                    onClose={() => menuGesture.finish(false)}
                />
            )}
            {!passive && target && !screen.ownsBackUnderlay && <RouteBackUnderlay href={target} />}
        </>
    );
};
