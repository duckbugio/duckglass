import {
    FloatingTooltip,
    useHoverDisclosure,
    useLiquidGlassMaterial,
    useMediaQuery,
} from '@duckbugio/glass-ui';
import {ResizeHandle} from '@duckbugio/glass-ui/page';
import {detectPlatform} from '@duckbugio/glass-ui/platform';
import {type FC, Fragment, useEffect, useMemo, useRef, useState} from 'react';
import {useLocation} from 'react-router';
import {useManifest, useScreen} from '../app/context';
import {type NavItem as NavItemData, useNavItems} from '../manifest/nav';
import {t as kit} from '../kitStrings';
import {t} from '../intl';
import {AccountEntry} from './Account';
import {type BadgeMotionOrder, NavItem} from './NavItem';
import {SidebarHeader} from './SidebarHeader';
import {revealActiveNavItem, useScrollEdges} from './scrollEdges';
import {
    SIDEBAR_EXPANDED_MIN_WIDTH,
    SIDEBAR_WIDTH_DEFAULT,
    SIDEBAR_WIDTH_MAX,
    SIDEBAR_WIDTH_MIN,
    useDesktopSidebarState,
} from './sidebarState';

const buildBadgeOrderById = (items: NavItemData[]): Map<string, BadgeMotionOrder> => {
    const badgeItems = items.filter((item) => (item.badge ?? 0) > 0);
    return new Map(
        badgeItems.map((item, index) => [
            item.id,
            {enter: index, exit: badgeItems.length - index - 1},
        ]),
    );
};

/** The sections in groups, with dividers between groups. */
export const SectionNav: FC<{
    items: NavItemData[];
    activeId: string | null;
    collapsed: boolean;
    /** Heads each titled group with its name. */
    titled?: boolean;
    badgeOrderById?: Map<string, BadgeMotionOrder>;
    onNavigate?: () => void;
}> = ({items, activeId, collapsed, titled, badgeOrderById, onNavigate}) => {
    const {pathname, search} = useLocation();
    const nav = useRef<HTMLElement>(null);
    useEffect(() => revealActiveNavItem(nav.current), [pathname, search, collapsed]);
    useScrollEdges(nav);
    return (
        <nav ref={nav} className="dg-shell-nav" aria-label={t('menu')}>
            {items.map((item) => (
                <Fragment key={item.id}>
                    {item.separatorBefore ? (
                        <span className="dg-shell-nav__divider" aria-hidden="true" />
                    ) : null}
                    {titled && item.groupTitle ? (
                        <h3 className="dg-shell-nav__group">{item.groupTitle}</h3>
                    ) : null}
                    <NavItem
                        item={item}
                        active={item.id === activeId}
                        collapsed={collapsed}
                        badgeOrder={badgeOrderById?.get(item.id) ?? {enter: 0, exit: 0}}
                        onNavigate={onNavigate}
                    />
                </Fragment>
            ))}
        </nav>
    );
};

/** The desktop and macOS sidebar: header, sections, footer extras, account, resize handle. */
export const Sidebar: FC<{
    width: number;
    onWidthChange: (width: number) => void;
    onResizingChange: (resizing: boolean) => void;
}> = ({width, onWidthChange, onResizingChange}) => {
    const manifest = useManifest();
    const screen = useScreen();
    const glassMaterial = useLiquidGlassMaterial();
    const sidebarRef = useRef<HTMLElement>(null);
    const [railInteractive, setRailInteractive] = useState(false);
    const {hoverProps, openFromHover} = useHoverDisclosure(railInteractive, setRailInteractive, {
        openOnFocus: true,
        nativeAnchorRef: sidebarRef,
    });
    const forceRail = useMediaQuery(`(max-width: ${SIDEBAR_EXPANDED_MIN_WIDTH - 1}px)`);
    const {collapsed, setTransitioning, toggle, transitioning} = useDesktopSidebarState(forceRail);
    const items = useNavItems();
    const badgeOrderById = useMemo(() => buildBadgeOrderById(items), [items]);
    const Footer = manifest.sidebarFooter;
    const compactFooter = detectPlatform() === 'macos';
    return (
        <aside
            ref={sidebarRef}
            {...hoverProps}
            className={`dg-shell-sidebar${collapsed ? ' dg-shell-sidebar--collapsed' : ''}${transitioning ? ' dg-shell-sidebar--transitioning' : ''}`}
            data-glass-material={glassMaterial || undefined}
            onTransitionEnd={(event) => {
                if (event.target === event.currentTarget && event.propertyName === 'width') {
                    setTransitioning(false);
                }
            }}
        >
            <SidebarHeader
                collapsed={collapsed}
                forceRail={forceRail}
                railInteractive={railInteractive}
                onNativeHover={openFromHover}
                onToggle={toggle}
            />
            <FloatingTooltip
                className="dg-shell-nav-tooltip"
                contentClassName="dg-shell-nav-tooltip__content"
                anchorSelector=".dg-shell-sidebar--collapsed .dg-shell-nav__item"
                content={(anchor) => anchor?.getAttribute('aria-label')}
            >
                <SectionNav
                    items={items}
                    activeId={screen.activeId}
                    collapsed={collapsed}
                    badgeOrderById={badgeOrderById}
                />
            </FloatingTooltip>
            <div className="dg-shell-sidebar__footer">
                {Footer ? (
                    <div className="dg-shell-utilities" data-compact={compactFooter || undefined}>
                        <Footer collapsed={collapsed || compactFooter} />
                    </div>
                ) : null}
                <AccountEntry collapsed={collapsed} />
            </div>
            {collapsed ? null : (
                <ResizeHandle
                    value={width}
                    minValue={SIDEBAR_WIDTH_MIN}
                    maxValue={SIDEBAR_WIDTH_MAX}
                    resetValue={SIDEBAR_WIDTH_DEFAULT}
                    growDirection="right"
                    ariaLabel={kit('layout.resizeSidebar')}
                    className="dg-shell-sidebar__resize-handle"
                    onValueChange={onWidthChange}
                    onResizingChange={onResizingChange}
                />
            )}
        </aside>
    );
};
