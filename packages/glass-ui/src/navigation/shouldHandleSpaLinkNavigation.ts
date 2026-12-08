import type {MouseEvent as ReactMouseEvent} from 'react';

/**
 * Reports whether a link click should be handled as an in-app SPA navigation
 * (i.e. `event.preventDefault()` + `navigate(...)`).
 *
 * Returns `true` only for a plain primary-button click with no modifier keys.
 * For a modified click (Cmd/Ctrl/Shift/Alt) or a non-primary button it returns
 * `false`, so the caller skips `preventDefault()` and lets the browser act on
 * the link's real `href` — e.g. Cmd/Ctrl+click opens it in a new tab instead of
 * routing inside the current one.
 */
export function shouldHandleSpaLinkNavigation(event: ReactMouseEvent): boolean {
    return (
        event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
    );
}
