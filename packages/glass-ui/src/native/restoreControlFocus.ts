import {focusNavigationItem} from '@duckbugio/glass-native';

/** Return keyboard focus to the control that currently owns its presentation. */
export function restoreControlFocus(anchor: HTMLElement | null | undefined) {
    if (!anchor?.isConnected || anchor.parentElement?.closest('[inert]')) return;
    let frame = anchor.ownerDocument.defaultView?.frameElement;
    while (frame) {
        if (!frame.isConnected || frame.closest('[inert]')) return;
        frame = frame.ownerDocument.defaultView?.frameElement;
    }
    const surfaceId = anchor.dataset.nativeGlassSurface;
    if (anchor.dataset.nativeGlassActive === 'true' && surfaceId)
        focusNavigationItem(surfaceId, anchor.dataset.nativeGlassItem ?? 'action').catch(
            () => undefined,
        );
    else if (!anchor.closest('[inert]')) anchor.focus({preventScroll: true});
}
