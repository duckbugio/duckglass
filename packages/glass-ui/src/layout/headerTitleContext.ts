import {createContext} from 'react';

/**
 * The title the surrounding header already shows: the shell's compact header, a settings
 * layer. A section heading equal to it is dropped instead of repeating it right below.
 * The app (or `glass-shell`) supplies it; the kit never reads the route.
 */
export const HeaderTitleContext = createContext<string | null>(null);
