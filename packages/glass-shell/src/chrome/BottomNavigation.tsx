import {NativeGlassNavigation} from '@duckbugio/glass-ui/native';
import {useNativeChromeScope} from '@duckbugio/glass-ui/page';
import {useCallback, useMemo} from 'react';
import {useLocation, useNavigate} from 'react-router';
import type {NavItem as NavItemData} from '../manifest/nav';
import {t} from '../intl';
import {NavItem} from './NavItem';
import {pageTransition} from './pageTransition';
import {scrollMobilePageToTop} from './scrollToTop';
import {tabHref, tabState} from './screenStack';
import {useTabsScope} from './tabs';
import {useNativeTabAnimations} from './useNativeTabAnimations';

/**
 * The dock: the system tab bar on iOS, its HTML counterpart elsewhere. A tab opens where
 * it was left; a tap on the open one goes to its first screen, then scrolls it to the top.
 */
export const BottomNavigation = ({
    items: tabs,
    selectedId,
    trailingInset = 0,
    searchExpanded = false,
}: {
    items: NavItemData[];
    selectedId: string | null;
    trailingInset?: number;
    searchExpanded?: boolean;
}) => {
    const scope = useTabsScope();
    const items = tabs.map((tab) =>
        scope === null || tab.id === selectedId
            ? tab
            : {...tab, href: tabHref(scope, tab.id) ?? tab.href},
    );
    const animations = useNativeTabAnimations(items);
    const nativeScope = useNativeChromeScope();
    const {pathname} = useLocation();
    const navigate = useNavigate();
    const openTab = useCallback(
        // Committed at once: the picture of the new page is taken right after it.
        (href: string, id: string) =>
            pageTransition(() => navigate(href, {flushSync: true, state: tabState(id)})),
        [navigate],
    );
    const activeHref = items.find(({id}) => id === selectedId)?.href;
    const atTabRoot = activeHref?.split('?')[0] === pathname.replace(/\/$/, '');
    const nativeItems = useMemo(
        () =>
            items.map((item) => ({
                ...item,
                title: item.shortTitle ?? item.title,
                symbol: item.icon.symbol || 'circle',
                imageTemplate: !item.avatar,
                animation: item.avatar ? undefined : animations[item.id],
            })),
        [items, animations],
    );
    // Five names do not fit beside the search button: the tabs keep their icons there.
    const compact = items.length > 4 && Boolean(trailingInset);
    return (
        <NativeGlassNavigation
            compact={compact}
            id={`${nativeScope ?? ''}dg-mobile-tabs`}
            items={nativeItems}
            selectedId={selectedId ?? undefined}
            onReselect={atTabRoot ? scrollMobilePageToTop : undefined}
            onNavigate={openTab}
            trailingInset={trailingInset}
            hidden={searchExpanded}
            label={t('menu')}
            className="dg-bottom-navigation"
        >
            <div className="dg-bottom-navigation__scroller" data-compact={compact || undefined}>
                {items.map((item) => (
                    <NavItem
                        key={item.id}
                        item={{...item, title: item.shortTitle ?? item.title}}
                        active={selectedId === item.id}
                        collapsed
                        state={tabState(item.id)}
                        onReselect={atTabRoot ? scrollMobilePageToTop : undefined}
                        badgeOrder={{enter: 0, exit: 0}}
                        className={`dg-bottom-navigation__item${selectedId === item.id ? ' dg-bottom-navigation__item_active' : ''}`}
                    />
                ))}
            </div>
        </NativeGlassNavigation>
    );
};
