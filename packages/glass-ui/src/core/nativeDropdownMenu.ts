import {type Sheet, prepareMenuGesture} from '@duckbugio/glass-native';
import {type IconSource, glassIconOf} from '../lib/icons';
import {nativeSvgSource, rasterizeNativeControlPoster} from '../native/nativeControlArtwork';

/** The button of a menu as UIKit draws it. */
export type NativeTrigger = {
    label: string;
    icon?: IconSource;
    /** The icon keeps the color the page gives it instead of the system's ink. */
    iconColor?: boolean;
    text?: string;
    disabled?: boolean;
    disclosure?: boolean;
};

type MenuArtworkItem = {nativeIconSelector?: string; icon?: IconSource | null};

/** A kit icon as a standalone 24 px SVG: the drawing the web menu and the pickers show. */
export function glassIconSource(icon: IconSource): string | undefined {
    const glass = glassIconOf(icon);
    if (!glass) return undefined;
    const svg = glass.svg.replace(/<svg\b/, '<svg width="24" height="24"');
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function prepareNativeRowMenu(
    sheet: Sheet,
    items: readonly MenuArtworkItem[],
    choose: (id: string | null) => void,
    owner: Document,
    row?: HTMLElement,
) {
    const artwork = readMenuActionArtwork(sheet.actions, items, row);
    if (!artwork) return prepareMenuGesture(sheet, choose, owner, row);
    let cancelled = false;
    let disarm: (() => void) | undefined;
    artwork
        .catch(() => sheet.actions)
        .then((actions) => {
            if (!cancelled) disarm = prepareMenuGesture({...sheet, actions}, choose, owner, row);
        });
    return () => {
        cancelled = true;
        disarm?.();
    };
}

/**
 * The app's artwork for every action of a native menu, so the long-press menu, the row's "…"
 * and the header's "…" (a native picker, which draws the same artwork) show one drawing per
 * item instead of SF Symbols in one and the kit's icons in another. Rich leading content is
 * read from the row by `nativeIconSelector`; a kit icon is rasterised from its own SVG.
 */
export function readMenuActionArtwork(
    actions: Sheet['actions'],
    items: readonly MenuArtworkItem[],
    row?: HTMLElement | null,
) {
    if (!items.some((item) => Boolean(item.nativeIconSelector) || Boolean(glassIconOf(item.icon))))
        return undefined;
    return Promise.all(
        actions.map(async (action, index) => {
            const {nativeIconSelector: selector, icon} = items[index] ?? {};
            const svg = selector && row?.querySelector<SVGSVGElement>(selector);
            const source = svg ? nativeSvgSource(svg) : icon && glassIconSource(icon);
            if (!source) return action;
            const image = await rasterizeNativeControlPoster(source);
            return image ? {...action, image} : action;
        }),
    );
}
