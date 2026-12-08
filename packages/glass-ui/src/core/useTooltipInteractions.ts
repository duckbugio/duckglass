import {isNode} from '../lib/dom/guards';
import {type RefObject, useEffect, useRef} from 'react';

/** Hover and focus timing of a tooltip, kept open while an interactive one is in use. */
export const useTooltipInteractions = ({
    anchorRef,
    tooltipRef,
    onOpenChange,
    interactive,
    closeDelay,
}: {
    anchorRef: RefObject<HTMLSpanElement | null>;
    tooltipRef: RefObject<HTMLDivElement | null>;
    onOpenChange: (open: boolean) => void;
    interactive: boolean;
    closeDelay: number;
}) => {
    const timerRef = useRef<number | null>(null);
    const contains = (node: EventTarget | null) =>
        isNode(node) &&
        (anchorRef.current?.contains(node) === true || tooltipRef.current?.contains(node) === true);
    const schedule = (nextOpen: boolean, delay: number) => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
            if (
                !nextOpen &&
                interactive &&
                (anchorRef.current?.matches(':hover') ||
                    tooltipRef.current?.matches(':hover') ||
                    contains(document.activeElement))
            )
                return;
            onOpenChange(nextOpen);
        }, delay);
    };
    const leave = (event: {relatedTarget: EventTarget | null}) => {
        if (interactive && (contains(event.relatedTarget) || contains(document.activeElement)))
            return;
        schedule(false, closeDelay);
    };
    useEffect(
        () => () => {
            if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        },
        [],
    );
    return {schedule, contains, leave};
};
