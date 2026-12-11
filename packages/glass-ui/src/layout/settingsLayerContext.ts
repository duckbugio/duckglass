import {type ReactNode, createContext} from 'react';
import type {NavigateOptions} from '../navigation/NavigationContext';

/**
 * Set while content is drawn inside a settings layer (a sheet over the page). Its toolbar is
 * then the layer's own, not the page's native filter rail.
 */
export type SettingsLayer = {label: string};

export const SettingsLayerContext = createContext<SettingsLayer | null>(null);

/**
 * Opens a settings `href` as a layer over the current page instead of navigating away. The app
 * (or `glass-shell`) supplies it; without it a settings button is a plain link.
 */
export type OpenSettings = (href: string, label: string, options?: NavigateOptions) => void;

export const SettingsOpenerContext = createContext<OpenSettings | null>(null);

/**
 * True while the page is drawn under a settings layer: its location is the covered one, not the
 * live URL, so it must not write the URL (sync its query, redirect) until the layer closes.
 */
export const SettingsBackgroundContext = createContext(false);

/** What the page shown in a layer puts in the layer's header line. */
export type LayerHeader = {title?: string; subtitle?: ReactNode; actions?: ReactNode};

/**
 * Inside a layer (`glassRoute({layer})`): sets the layer's header from the page it shows (a
 * record names the layer and puts its "…" there once it has loaded); `null` restores the
 * route's title. Null outside a layer, where the page draws its own header.
 */
export const LayerHeaderContext = createContext<((header: LayerHeader | null) => void) | null>(
    null,
);

/** Inside a layer: closes it (after a delete, say), as its close button does. */
export const LayerCloseContext = createContext<(() => void) | null>(null);
