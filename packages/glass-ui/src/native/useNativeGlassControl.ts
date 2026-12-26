import {useNativeGlassId} from './useNativeGlassId';
import {type RefObject, useMemo} from 'react';
import {
    type MountOptions,
    type NavigationAction,
    type NavigationItem,
    type PickerOpenChange,
} from '@duckbugio/glass-native';
import {useTabletLayout} from '../layout/useTabletLayout';
import './NativeGlassNavigation.scss';
import {readNativeControlArtwork} from './nativeControlArtwork';
import {useNativeControlPresentation} from './nativeSemanticSurface';
import {dismissNativeOutsideOverlays} from '../core/useOverlayLayer';

// Controls beside the iPad rail use its accent; AppKit keeps the theme accent.
type Options = {
    label: string;
    tooltip?: string;
    symbol: string;
    /** The side of the control's own artwork, in points. */
    iconSize?: number;
    /** The artwork is a picture (an avatar) and keeps its colors. */
    picture?: boolean;
    compact?: boolean;
    hideTitle?: boolean;
    disclosure?: boolean;
    selected?: boolean;
    filterRail?: boolean;
    badge?: number;
    indicators?: NavigationItem['indicators'];
    disabled?: boolean;
    prominent?: boolean;
    enabled?: boolean;
    onActivate: (action: NavigationAction) => void;
    onHover?: (entered: boolean) => void;
    picker?: NavigationItem['picker'];
    onPickerChange?: MountOptions['onPickerChange'];
    onPickerQuery?: MountOptions['onPickerQuery'];
    onPickerOpenChange?: MountOptions['onPickerOpenChange'];
};

/** Reuses the real control as geometry and popup anchor, without changing its layout parent. */
export function useNativeGlassControl(anchor: RefObject<HTMLElement | null>, options: Options) {
    const id = useNativeGlassId();
    const filterTintToken = useTabletLayout() ? '--dg-filter-rail-accent' : '--dg-ui-accent';
    const configuration = useMemo(
        () => ({
            id,
            presentation: 'buttons' as const,
            selectedTintToken: options.filterRail ? filterTintToken : undefined,
            compact: options.compact ?? true,
            items: [
                {
                    id: 'action',
                    title: options.label,
                    hideTitle: options.hideTitle,
                    tooltip: options.tooltip,
                    symbol: options.symbol,
                    iconSize: options.iconSize,
                    imageTemplate: options.picture ? false : undefined,
                    disabled: options.disabled,
                    prominent: options.prominent,
                    disclosure: options.disclosure,
                    selected: options.selected,
                    badge: options.badge,
                    indicators: options.indicators,
                    picker: options.picker,
                },
            ],
            onAction: (action: NavigationAction) => {
                dismissNativeOutsideOverlays(anchor.current);
                options.onActivate(action);
            },
            onPickerChange: options.onPickerChange,
            onPickerQuery: options.onPickerQuery,
            onPickerOpenChange: (event: PickerOpenChange) => {
                if (event.open) dismissNativeOutsideOverlays(anchor.current);
                options.onPickerOpenChange?.(event);
            },
            onHover: options.onHover,
            // The rail shows the web icon instead of a lookalike system symbol, a picture itself.
            getItemImage:
                options.filterRail || options.picture ? readNativeControlArtwork : undefined,
        }),
        [
            id,
            options.label,
            options.tooltip,
            options.symbol,
            options.iconSize,
            options.picture,
            options.compact,
            options.hideTitle,
            options.disabled,
            options.prominent,
            options.disclosure,
            options.selected,
            options.filterRail,
            filterTintToken,
            options.badge,
            options.indicators,
            options.onActivate,
            options.onHover,
            options.picker,
            options.onPickerChange,
            options.onPickerQuery,
            options.onPickerOpenChange,
            anchor,
        ],
    );
    const {native} = useNativeControlPresentation(
        anchor,
        configuration,
        options.enabled ?? true,
        options.filterRail,
    );
    return {...native, 'data-native-glass-compact': options.compact ?? true};
}
