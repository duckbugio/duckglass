import {type ReactNode, createContext, useContext} from 'react';

/** The previous screen a Back uncovers, as its page draws it: its title and its content. */
export type BackUnderlayScreen = {title: string; children: ReactNode};

/**
 * Draws the shell's chrome of an uncovered screen around its content: the header controls, tab
 * bar and docked search that screen shows. The shell supplies it and a page's underlay renders
 * it, so the destination's real chrome takes over the same native controls when the pop arrives.
 */
export const BackUnderlayChromeContext = createContext<
    ((screen: BackUnderlayScreen) => ReactNode) | null
>(null);

export const useBackUnderlayChrome = () => useContext(BackUnderlayChromeContext);
