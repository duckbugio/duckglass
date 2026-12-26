import {type CSSProperties, type ReactNode, useCallback, useMemo, useRef, useState} from 'react';
import type {NavigationAction, NavigationItem, TabPlatter} from '@duckbugio/glass-native';
import {useLiquidGlassMaterial} from '../lib/useLiquidGlassMaterial';
import {useLiquidGlass} from '../appearance/index';
import {useNativeGlassNavigate} from './useNativeGlassNavigate';
import {useNativeGlassSurface} from './useNativeGlassSurface';
import {useNativeTabBarLayout} from './useNativeTabBarLayout';
import './NativeGlassNavigation.scss';

export type NativeGlassNavItem = NavigationItem & {href: string};

type NativeGlassNavigationProps = {
    id: string;
    items: NativeGlassNavItem[];
    selectedId?: string;
    onReselect?: (id: string) => void;
    /** How the app opens a tab's page; the navigation context by default. */
    onNavigate?: (href: string, id: string) => void;
    compact?: boolean;
    /** CSS pixels the native tab bar leaves free at its trailing edge. */
    trailingInset?: number;
    hidden?: boolean;
    className: string;
    label: string;
    children: ReactNode;
};

/** What the native bar reports about its place on the screen. */
function useTabBarLayout() {
    const [bottomInset, setBottomInset] = useState(0);
    const [platter, setPlatter] = useState<TabPlatter | undefined>(undefined);
    const onLayout = useCallback(
        ({bottomInset: inset, platter: measured}: {bottomInset: number; platter?: TabPlatter}) => {
            setBottomInset(inset);
            // Only the layout event measures the platter; an update's own result reports the
            // inset alone and must not clear it. A bar that leaves takes its inset to zero.
            if (!measured) return;
            setPlatter((previous) =>
                previous?.height === measured.height &&
                previous.bottom === measured.bottom &&
                previous.left === measured.left &&
                previous.width === measured.width
                    ? previous
                    : measured,
            );
        },
        [],
    );
    return {bottomInset, platter, onLayout};
}

/** Application routing stays outside the independent native plugin. */
export const NativeGlassNavigation = ({
    id,
    items,
    selectedId,
    onReselect,
    onNavigate,
    compact = false,
    trailingInset = 0,
    hidden = false,
    className,
    label,
    children,
}: NativeGlassNavigationProps) => {
    const anchor = useRef<HTMLElement>(null);
    const navigate = useNativeGlassNavigate();
    const {bottomInset, platter, onLayout} = useTabBarLayout();
    const liquidGlass = useLiquidGlass();
    // The glass imitation needs the material itself, not only the preference.
    const glassMaterial = useLiquidGlassMaterial();
    const options = useMemo(
        () => ({
            id,
            items,
            selectedId: items.some((item) => item.id === selectedId) ? selectedId : undefined,
            selectedTintToken: '--dg-text-accent',
            compact,
            trailingInset,
            blocked: hidden,
            presentation: 'tabBar' as const,
            onLayout,
            onAction: (action: NavigationAction) => {
                const item = items.find((entry) => entry.id === action.itemId);
                if (!item) return;
                const plain = !Object.values(action.modifiers ?? {}).some(Boolean);
                if (item.id === selectedId && onReselect && plain) {
                    onReselect(item.id);
                } else if (onNavigate && plain) {
                    onNavigate(item.href, item.id);
                } else {
                    navigate(item.href, action);
                }
            },
        }),
        [
            id,
            items,
            selectedId,
            compact,
            trailingInset,
            hidden,
            navigate,
            onLayout,
            onReselect,
            onNavigate,
        ],
    );
    const active = useNativeGlassSurface(anchor, options);
    const layoutInset = liquidGlass ? bottomInset : 0;
    useNativeTabBarLayout(anchor, layoutInset, liquidGlass ? platter : undefined);
    return (
        <nav
            ref={anchor}
            className={className}
            style={{'--dg-native-tab-bar-inset': `${layoutInset}px`} as CSSProperties}
            aria-label={label}
            data-toast-obstacle={hidden ? undefined : 'dock'}
            data-glass-enabled={liquidGlass}
            data-glass-material={glassMaterial ? glassMaterial : undefined}
            data-native-glass-active={active ? true : undefined}
            inert={active ? true : undefined}
        >
            {children}
        </nav>
    );
};
