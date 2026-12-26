import {useDecideHeaderMotion} from './headerMotion';
import {isElement, useCompactViewport} from '@duckbugio/glass-ui';
import {SideBarToolbarTarget, useActiveMobileHeaderSlot} from '@duckbugio/glass-ui/internal';
import {nativeGlassScope} from '@duckbugio/glass-ui/page';
import {
    type CSSProperties,
    type ReactNode,
    type RefObject,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import {useLocation, useNavigationType} from 'react-router';
import {CoveredLocation, useManifest, useScreen} from '../app/context';
import {OverlayHost} from './Overlay';
import {DesktopHeading} from './DesktopHeading';
import {MobileChrome} from './MobileChrome';
import {Sidebar} from './Sidebar';
import {WindowTitle} from './WindowTitle';
import {ShellNativeGlassScope} from './nativeScope';
import {restoreScroll, screenViewport} from './restoreScroll';
import {noteScreen, openedTab, scrollMark, setScrollMark} from './screenStack';
import {useSidebarWidth} from './sidebarState';
import '../styles/index.scss';

/**
 * A new screen on a phone starts at its top; Back and a tab return to where the screen was left,
 * as a navigation stack does. A sheet or a filter change keeps the scroll.
 */
function useMobileScreenScroll(isMobile: boolean, content: RefObject<HTMLElement | null>) {
    useDecideHeaderMotion();
    const location = useLocation();
    const navigation = useNavigationType();
    const last = useRef<{screen: string; key: string} | null>(null);
    // While rendering: the screen drawn under this one asks where it was left in the same pass.
    noteScreen(location, navigation);
    useLayoutEffect(() => {
        if (!isMobile) {
            last.current = null;
            return undefined;
        }
        const screen = nativeGlassScope(location);
        const element = content.current;
        const previous = last.current;
        last.current = {screen, key: location.key};
        if (!element || !previous || previous.screen === screen) return undefined;
        const returns = navigation === 'POP' || openedTab(location);
        const mark = returns ? scrollMark(location.key) : undefined;
        if (mark) return restoreScroll(element, mark);
        if (element.scrollTop) element.scrollTo({top: 0});
        return undefined;
    }, [isMobile, location, navigation, content]);
    // The content appears after the shell's first render (a loading screen), so the document
    // listens: every scroll inside the content marks the screen on top of the history.
    useLayoutEffect(() => {
        if (!isMobile) return undefined;
        const key = location.key;
        const remember = (event: Event) => {
            const element = content.current;
            const target = isElement(event.target) ? event.target : null;
            if (!element || !target || !element.contains(target)) return;
            setScrollMark(key, {
                main: element.scrollTop,
                viewport: screenViewport(element)?.scrollTop ?? 0,
            });
        };
        document.addEventListener('scroll', remember, {passive: true, capture: true});
        return () => document.removeEventListener('scroll', remember, {capture: true});
    }, [isMobile, location.key, content]);
}

function Shell({isMobile, children}: {isMobile: boolean; children: ReactNode}) {
    const content = useRef<HTMLElement>(null);
    useMobileScreenScroll(isMobile, content);
    useCompactViewport(isMobile);
    const [sidebarResizing, setSidebarResizing] = useState(false);
    const [sidebarWidth, setSidebarWidth] = useSidebarWidth(sidebarResizing);
    const headerSlot = useActiveMobileHeaderSlot();
    const {overlay} = useManifest();
    const overlayHost = overlay ? <OverlayHost overlay={overlay} content={content} /> : null;
    const immersive = useScreen().layout === 'immersive' ? ' dg-app-shell--immersive' : '';

    if (isMobile) {
        return (
            <ShellNativeGlassScope>
                <div
                    className={`dg-app-shell dg-app-shell--mobile dg-mobile-shell${immersive}`}
                    data-native-glass-layout-root
                    style={
                        {
                            '--dg-mobile-header-slot-height': `${headerSlot?.height ? headerSlot.height + 10 : 0}px`,
                        } as CSSProperties
                    }
                >
                    <MobileChrome />
                    <main ref={content} className="dg-app-shell__content">
                        {children}
                    </main>
                    {overlayHost}
                </div>
            </ShellNativeGlassScope>
        );
    }

    return (
        <div
            className={`dg-app-shell${sidebarResizing ? ' dg-app-shell--resizing' : ''}${immersive}`}
            style={{'--dg-shell-sidebar-expanded-width': `${sidebarWidth}px`} as CSSProperties}
        >
            <WindowTitle />
            <div className="dg-app-shell__body">
                <Sidebar
                    width={sidebarWidth}
                    onWidthChange={setSidebarWidth}
                    onResizingChange={setSidebarResizing}
                />
                <main ref={content} className="dg-app-shell__content">
                    <DesktopHeading />
                    {children}
                </main>
            </div>
            <SideBarToolbarTarget />
            {overlayHost}
        </div>
    );
}

/**
 * The chrome of every device around the route content: the desktop and macOS sidebar, or the
 * phone's header, dock and drawer. The chrome describes the page under an open sheet.
 */
export const AppShell = ({isMobile, children}: {isMobile: boolean; children: ReactNode}) => (
    <CoveredLocation content={children}>
        {(content) => <Shell isMobile={isMobile}>{content}</Shell>}
    </CoveredLocation>
);
