import {createContext} from 'react';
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
