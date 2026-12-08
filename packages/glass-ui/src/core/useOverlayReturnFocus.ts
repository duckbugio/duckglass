import {type FocusEvent, useEffect, useRef} from 'react';
import {activeElementOf, htmlElementOf} from './overlayFocus';

export function useOverlayReturnFocus(open: boolean, owner?: Document) {
    const entry = useRef<{root: HTMLElement; target: HTMLElement | null} | null>(null);
    const opening = useRef<{open: boolean; target: HTMLElement | null}>({
        open: false,
        target: null,
    });
    if (open && !opening.current.open)
        opening.current.target = htmlElementOf(activeElementOf(owner));
    opening.current.open = open;
    useEffect(() => {
        if (!open) entry.current = null;
    }, [open]);
    const capture = (event: FocusEvent<HTMLElement>) => {
        const root = event.currentTarget;
        if (entry.current?.root === root || !root.contains(event.target)) return;
        if (event.relatedTarget && root.contains(event.relatedTarget)) return;
        // React child autofocus runs before the parent overlay effect and ref attachment.
        entry.current = {
            root,
            target: htmlElementOf(event.relatedTarget) ?? opening.current.target,
        };
    };
    return {entry, capture, opening};
}
