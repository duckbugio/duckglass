import type {FC, ReactNode} from 'react';
import {getCompactMediaQuery} from '../../layout/breakpoints';
import {useOptionalLayoutMedia} from '../../layout/layoutMediaContext';
import {useMediaQuery} from '../../lib/useMediaQuery';
import {t} from '../../intl';

import './SideMenuLayout.scss';

const noop = () => {};

export type SideMenuLayoutMenuHelpers = {
    closeMobileDrawer: () => void;
};

export type SideMenuLayoutProps = {
    menu: ReactNode | ((helpers: SideMenuLayoutMenuHelpers) => ReactNode);
    content: ReactNode;
    menuWidth?: number;
    gap?: number;
    mobileMenuTitle?: ReactNode;
    mobileMenuOpenLabel?: ReactNode;
    /** Additional elements on the right in the mobile header (icons-buttons, etc.). */
    mobileToolbarEnd?: ReactNode;
    /** Hide the mobile header with the menu button and drawer (full width content). */
    suppressMobileToolbar?: boolean;
    /** A single desktop surface with a menu, separator and scrollable content. */
    island?: boolean;
};

function resolveMenu(
    menu: ReactNode | ((helpers: SideMenuLayoutMenuHelpers) => ReactNode),
    closeMobileDrawer: () => void,
): ReactNode {
    return typeof menu === 'function' ? menu({closeMobileDrawer}) : menu;
}

const ROOT = 'dg-side-menu-layout';

/** `dg-side-menu-layout__<element>` plus `_<modifier>` for each set modifier. */
function b(
    element?: string | Record<string, boolean>,
    modifiers: Record<string, boolean> = {},
): string {
    const name = typeof element === 'string' ? `${ROOT}__${element}` : ROOT;
    const mods = typeof element === 'string' ? modifiers : (element ?? {});
    return [
        name,
        ...Object.entries(mods)
            .filter(([, on]) => on)
            .map(([key]) => `${name}_${key}`),
    ].join(' ');
}

function frameStyle(
    isMobile: boolean,
    island: boolean,
    width: number,
    gap: number,
): React.CSSProperties | undefined {
    return isMobile
        ? undefined
        : {
              display: 'grid',
              gridTemplateColumns: `${width}px minmax(0, 1fr)`,
              gap: island ? undefined : gap,
              alignItems: island ? 'stretch' : 'start',
          };
}
function menuStyle(isMobile: boolean, hidden: boolean): React.CSSProperties | undefined {
    if (hidden) return {display: 'none'};
    return isMobile ? undefined : {minWidth: 0};
}

function menuLabel(title: ReactNode, openLabel: ReactNode) {
    const label = title ?? openLabel ?? t('layout.sideMenu.defaultTitle');
    return typeof label === 'string' ? label : t('layout.sideMenu.defaultTitle');
}

function useMobileLayout() {
    const media = useOptionalLayoutMedia();
    const narrow = useMediaQuery(getCompactMediaQuery());
    return media?.isMobileLayout ?? narrow;
}

export const SideMenuLayout: FC<SideMenuLayoutProps> = ({
    menu,
    content,
    menuWidth,
    gap = 24,
    mobileMenuTitle,
    mobileMenuOpenLabel,
    mobileToolbarEnd,
    suppressMobileToolbar = false,
    island = false,
}) => {
    /* The default width of the sidebar is different for two modes:
     *  Default (without island): 220px - historical size, no breaking anything.
     *  Island: 260px – uniform width of navigation on settings/admin pages
     *    sufficient for long points and scroll bars.
     * The clearly transmitted `menuWidth` always wins. */
    const resolvedMenuWidth = menuWidth ?? (island ? 260 : 220);
    const isMobile = useMobileLayout();

    const mobileMenuLabel = menuLabel(mobileMenuTitle, mobileMenuOpenLabel);
    const resolvedMenu = resolveMenu(menu, noop);

    return (
        <div
            className={b({
                island: !isMobile && island,
                mobile: isMobile,
                navHidden: isMobile && suppressMobileToolbar,
            })}
            data-layout-debug-layer="frame"
            style={frameStyle(isMobile, island, resolvedMenuWidth, gap)}
        >
            <nav
                className={isMobile ? b('bottom-nav') : b('menu')}
                hidden={isMobile && suppressMobileToolbar}
                aria-label={mobileMenuLabel}
                data-layout-debug-layer="menu"
                style={menuStyle(isMobile, isMobile && suppressMobileToolbar)}
            >
                <div className={isMobile ? b('bottom-nav-menu') : b('menu-items')}>
                    {resolvedMenu}
                </div>
            </nav>
            <div
                className={b('content')}
                data-layout-debug-layer="workspace"
                data-layout-debug-scroll-owner="settings-content"
                data-layout-debug-scroll-axis="y"
                style={{minWidth: 0}}
            >
                <div className={b('content-inner')} data-layout-debug-layer="content">
                    {content}
                </div>
            </div>
            {isMobile && mobileToolbarEnd ? (
                <div className={b('mobile-toolbar', {withEnd: true})}>
                    <div className={b('mobile-toolbar-end')}>{mobileToolbarEnd}</div>
                </div>
            ) : null}
        </div>
    );
};
