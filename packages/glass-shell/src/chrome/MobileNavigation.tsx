import {useTabSwipe} from '../gestures/useTabSwipe';
import {useLayoutMedia} from '@duckbugio/glass-ui';
import {
    MobileSearchDockTarget,
    MobileToolbarScopeContext,
    useMobileSearchDocked,
} from '@duckbugio/glass-ui/internal';
import {SearchFieldSkeleton} from '@duckbugio/glass-ui/page';
import {isIPad, useSideBar} from '@duckbugio/glass-ui/platform';
import {type CSSProperties, useLayoutEffect, useRef, useState} from 'react';
import {useManifest, useScreen} from '../app/context';
import {dockItems, useAccountItem, useNavItems} from '../manifest/nav';
import {BottomNavigation} from './BottomNavigation';

/**
 * Room the docked search takes at the trailing edge, in CSS pixels. The native tab bar spans
 * the whole webview, so it is told how far to stop short. It is measured from the dock's own
 * trailing edge, which moves with the page: a search docking while the menu reveal still holds
 * the page aside (a route opened from the menu) measured 0 against the window and left the
 * native bar under the search circle.
 */
function useDockedSearchInset(docked: boolean) {
    const ref = useRef<HTMLDivElement>(null);
    const [value, setValue] = useState(0);
    const [expanded, setExpanded] = useState(false);
    useLayoutEffect(() => {
        const dock = ref.current;
        const slot = dock?.querySelector('.dg-mobile-search-dock');
        if (!docked || !dock || !slot) {
            setValue(0);
            setExpanded(false);
            return undefined;
        }
        const measure = () => {
            const searchExpanded = Boolean(slot.querySelector('[data-search-expanded]'));
            setExpanded(searchExpanded);
            if (searchExpanded) return;
            setValue(
                Math.max(
                    0,
                    Math.round(
                        dock.getBoundingClientRect().right - slot.getBoundingClientRect().left,
                    ),
                ),
            );
        };
        measure();
        const observer = new MutationObserver(measure);
        observer.observe(slot, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['data-search-expanded'],
        });
        const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
        resize?.observe(slot);
        window.addEventListener('resize', measure);
        return () => {
            observer.disconnect();
            resize?.disconnect();
            window.removeEventListener('resize', measure);
        };
    }, [docked]);
    return {ref, value, expanded};
}

/** The dock items of the current screen: its group's sections (first group: and the account). */
export function useDockItems() {
    const manifest = useManifest();
    const screen = useScreen();
    const items = useNavItems();
    const account = useAccountItem();
    const dock = dockItems(manifest, items, account, screen.activeId);
    return {dock: dock.length < 2 ? [] : dock, screen};
}

/** The phone's dock with the search circle beside it; a group of one has no dock. */
export const MobileNavigation = () => {
    const {dock, screen} = useDockItems();
    const {tabSwipe = false} = useManifest();
    useTabSwipe(
        tabSwipe && dock.length > 1 && Boolean(screen.root) && !isIPad(),
        dock,
        screen.activeId,
    );
    const searchDocked = useMobileSearchDocked();
    const trailingInset = useDockedSearchInset(searchDocked);
    if (!dock.length) return null;
    return (
        <div
            ref={trailingInset.ref}
            className={`dg-mobile-nav${searchDocked ? ' dg-mobile-nav--search' : ''}`}
            // A wide web layout sizes the dock to its tabs.
            style={{'--dg-mobile-dock-items': dock.length} as CSSProperties}
        >
            <BottomNavigation
                items={dock}
                selectedId={screen.activeId}
                trailingInset={trailingInset.value}
                searchExpanded={trailingInset.expanded}
            />
            {screen.section?.dockSearch === false ? null : <MobileSearchDockTarget />}
        </div>
    );
};

/** While a root screen with a docked search loads, its circle already holds the dock's room. */
export function DockSearchFallback() {
    const {dock, screen} = useDockItems();
    const {isMobileLayout} = useLayoutMedia();
    const sideBar = useSideBar();
    if (
        !isMobileLayout ||
        sideBar ||
        isIPad() ||
        !dock.length ||
        !screen.root ||
        screen.section?.dockSearch === false
    )
        return null;
    return (
        <MobileToolbarScopeContext value>
            <SearchFieldSkeleton />
        </MobileToolbarScopeContext>
    );
}
