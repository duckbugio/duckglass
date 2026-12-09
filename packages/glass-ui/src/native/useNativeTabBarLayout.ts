import {type RefObject, useLayoutEffect} from 'react';
import type {TabPlatter} from '@duckbugio/glass-native';

/**
 * Let the host scroll beneath system chrome while retaining a measured safe bottom inset. The
 * floating bar's platter, which UIKit sizes, also sets the search docked beside it.
 */
export function useNativeTabBarLayout(
    anchor: RefObject<HTMLElement | null>,
    bottomInset: number,
    platter?: TabPlatter,
) {
    useLayoutEffect(() => {
        const element = anchor.current;
        const root = element?.closest<HTMLElement>('[data-native-glass-layout-root]');
        if (!element || !root) return undefined;
        root.style.setProperty('--dg-native-bottom-inset', `${bottomInset}px`);
        if (bottomInset > 0) root.dataset.nativeTabBar = 'true';
        else delete root.dataset.nativeTabBar;
        if (bottomInset > 0 && platter) {
            root.style.setProperty('--dg-native-tab-height', `${platter.height}px`);
            root.style.setProperty('--dg-native-tab-bottom', `${platter.bottom}px`);
            if (platter.width) {
                element.style.setProperty('--dg-native-tab-left', `${platter.left ?? 0}px`);
                element.style.setProperty('--dg-native-tab-width', `${platter.width}px`);
            }
        } else {
            root.style.removeProperty('--dg-native-tab-height');
            root.style.removeProperty('--dg-native-tab-bottom');
            element.style.removeProperty('--dg-native-tab-left');
            element.style.removeProperty('--dg-native-tab-width');
        }
        return () => {
            root.style.removeProperty('--dg-native-bottom-inset');
            root.style.removeProperty('--dg-native-tab-height');
            root.style.removeProperty('--dg-native-tab-bottom');
            delete root.dataset.nativeTabBar;
        };
    }, [anchor, bottomInset, platter?.height, platter?.bottom, platter?.left, platter?.width]);
}
