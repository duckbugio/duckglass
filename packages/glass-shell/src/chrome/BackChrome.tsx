import {type BackUnderlayScreen, useActiveMobileHeaderLead} from '@duckbugio/glass-ui/internal';
import {type ReactNode, useCallback} from 'react';
import {useManifest, useScreen} from '../app/context';
import {MenuButton} from './MenuButton';
import {MobileNavigation} from './MobileNavigation';
import {MobileTopBar} from './MobileTopBar';
import {ShellNativeGlassScope} from './nativeScope';
import {useScrollBehind} from './restoreScroll';

const ignore = () => undefined;

/**
 * The chrome of the previous screen a page's own Back uncovers (a page that draws its own
 * underlay, as a thread over its list), as the open shell draws it on a root: the menu control,
 * title, page actions and the dock, in the shell's own metrics. Its native controls are scoped to
 * the screen Back goes to (the page's registered Back, else its route's parent), so the
 * destination's header and tab bar take them over in place instead of flashing on the pop.
 */
export function BackChrome({title, children}: {title: string; children: ReactNode}) {
    const lead = useActiveMobileHeaderLead();
    const screen = useScreen();
    const {phoneMenu, dock} = useManifest();
    const withMenu = phoneMenu !== false && !dock;
    const destination = lead?.backHref ?? screen.backHref ?? undefined;
    const content = useScrollBehind(destination);
    return (
        <ShellNativeGlassScope href={destination}>
            <div className="dg-mobile-shell dg-back-chrome" data-native-glass-layout-root>
                <header className="dg-mobile-header">
                    <MobileTopBar
                        pageTitle={title}
                        menu={withMenu ? <MenuButton /> : null}
                        showBackButton={false}
                        onBack={ignore}
                    />
                </header>
                <div ref={content} className="dg-back-chrome__content">
                    {children}
                </div>
                <MobileNavigation />
            </div>
        </ShellNativeGlassScope>
    );
}

/** The chrome a page's Back underlay draws, for `BackUnderlayChromeContext` around route content. */
export const useBackChrome = () =>
    useCallback(
        ({title, children}: BackUnderlayScreen) => (
            <BackChrome title={title}>{children}</BackChrome>
        ),
        [],
    );
