import {createContext} from 'react';

/**
 * The title of the sheet a piece of content is drawn in. A section heading equal to it is
 * dropped instead of repeating the sheet's header right above it (D-055).
 */
export const SheetTitleContext = createContext<string | null>(null);
