import {type RefObject, useEffect, useRef} from 'react';

export const hasNativeTooltipOwner = (anchor: HTMLElement | null) =>
    Boolean(
        anchor?.closest('[data-native-glass-active="true"]') ??
        anchor?.querySelector('[data-native-glass-active="true"]'),
    );

/** Only acknowledged native controls own system help; DOM fallbacks keep web help. */
export function useNativeTooltipOwner(
    open: boolean,
    hide: () => void,
    anchor: RefObject<HTMLElement | null>,
    trigger: RefObject<HTMLElement | null>,
) {
    useEffect(() => {
        if (!open || !trigger.current) return undefined;
        const update = () => {
            if (hasNativeTooltipOwner(anchor.current)) hide();
        };
        update();
        const observer = new MutationObserver(update);
        observer.observe(trigger.current, {
            subtree: true,
            attributes: true,
            attributeFilter: ['data-native-glass-active'],
        });
        return () => observer.disconnect();
    }, [open, hide, anchor, trigger]);
    return open && !hasNativeTooltipOwner(anchor.current);
}

export function useTooltipAnchor(
    selector: string | undefined,
    trigger: RefObject<HTMLElement | null>,
    hide: () => void,
) {
    const delegated = useRef<HTMLElement>(null);
    const anchorRef = selector ? delegated : trigger;
    const selectAnchor = (target: EventTarget, boundary: HTMLElement) => {
        if (!selector) return !hasNativeTooltipOwner(boundary);
        const element = (target as Node).nodeType === 1 ? (target as Element) : null;
        const match = element?.closest<HTMLElement>(selector) ?? null;
        const anchor = match && boundary.contains(match) ? match : null;
        if (anchor !== delegated.current || !anchor) hide();
        delegated.current = anchor;
        return Boolean(anchor) && !hasNativeTooltipOwner(anchor);
    };
    return {anchorRef, selectAnchor};
}
