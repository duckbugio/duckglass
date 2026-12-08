import type {MouseEvent as ReactMouseEvent} from 'react';

import {shouldHandleSpaLinkNavigation} from './shouldHandleSpaLinkNavigation';

/**
 * Click handler for an item with a real `href`, the route of which changes
 * not through `navigate`, but by its own setter (`setSearchParams`, `setSection`)
 * The usual click goes to `onNavigate`, click from Cmd/Ctrl/Shift/Alt and click
 * the wheel to the browser, so a new tab is opened.
 *
 * For the transition to the usual `navigate` is `useSpaLinkProps` - it also gives `href`.
 */
export const spaLinkClickHandler =
    (onNavigate: () => void) =>
    (event: ReactMouseEvent): void => {
        if (!shouldHandleSpaLinkNavigation(event)) return;
        event.preventDefault();
        onNavigate();
    };
