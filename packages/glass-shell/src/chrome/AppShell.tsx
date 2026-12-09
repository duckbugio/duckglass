import {useCompactViewport} from '@duckbugio/glass-ui';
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
import {useLocation} from 'react-router';
import {CoveredLocation} from '../app/context';
import {DesktopHeading} from './DesktopHeading';
import {MobileChrome} from './MobileChrome';
import {Sidebar} from './Sidebar';
import {WindowTitle} from './WindowTitle';
import {ShellNativeGlassScope} from './nativeScope';
import {useSidebarWidth} from './sidebarState';
import '../styles/index.scss';

/** A new screen on a phone starts at its top; a sheet or a filter change keeps the scroll. */
function useMobileScreenScroll(isMobile: boolean, content: RefObject<HTMLElement | null>) {
    const location = useLocation();
    const last = useRef<string>(null);
    useLayoutEffect(() => {
        if (!isMobile) {
            last.current = null;
            return;
        }
        const screen = nativeGlassScope(location);
        const element = content.current;
        if (screen !== last.current && element?.scrollTop) element.scrollTo({top: 0});
        last.current = screen;
    }, [isMobile, location, content]);
}

function Shell({isMobile, children}: {isMobile: boolean; children: ReactNode}) {
    const content = useRef<HTMLElement>(null);
    useMobileScreenScroll(isMobile, content);
    useCompactViewport(isMobile);
    const [sidebarResizing, setSidebarResizing] = useState(false);
    const [sidebarWidth, setSidebarWidth] = useSidebarWidth(sidebarResizing);
    const headerSlot = useActiveMobileHeaderSlot();

    if (isMobile) {
        return (
            <ShellNativeGlassScope>
                <div
                    className="dg-app-shell dg-app-shell--mobile dg-mobile-shell"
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
                </div>
            </ShellNativeGlassScope>
        );
    }

    return (
        <div
            className={`dg-app-shell${sidebarResizing ? ' dg-app-shell--resizing' : ''}`}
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
