import {
    type FocusEvent as ReactFocusEvent,
    type PointerEvent as ReactPointerEvent,
    type RefObject,
    useEffect,
    useRef,
    useState,
} from 'react';
import {hasNativeOwnerActivity} from '../core/useOverlayLayer';

export const HOVER_DISCLOSURE_CLOSE_DELAY_MS = 100;
// Nested popups can mount under a stationary pointer before their first pointermove.
let lastHoverPosition: {x: number; y: number} | undefined;

const useHoverReentryGuard = (open: boolean) => {
    const previousOpen = useRef(open);
    const blocked = useRef(false);
    const position = useRef(lastHoverPosition ?? {x: 0, y: 0});
    if (previousOpen.current && !open) blocked.current = true;
    previousOpen.current = open;
    useEffect(() => {
        position.current = lastHoverPosition ?? position.current;
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') blocked.current = true;
        };
        const move = (event: PointerEvent) => {
            if (event.clientX !== position.current.x || event.clientY !== position.current.y)
                blocked.current = false;
            position.current = {x: event.clientX, y: event.clientY};
            lastHoverPosition = position.current;
        };
        window.addEventListener('keydown', escape, true);
        document.addEventListener('pointermove', move);
        return () => {
            window.removeEventListener('keydown', escape, true);
            document.removeEventListener('pointermove', move);
        };
    }, []);
    return {
        enter: (event?: {clientX: number; clientY: number}) => {
            // Removing a popup can expose a sibling under the stationary pointer.
            if (event && lastHoverPosition) {
                const stationary =
                    event.clientX === lastHoverPosition.x && event.clientY === lastHoverPosition.y;
                if (stationary) {
                    blocked.current = true;
                    return false;
                }
            }
            if (
                event &&
                (event.clientX !== position.current.x || event.clientY !== position.current.y)
            )
                blocked.current = false;
            return !blocked.current;
        },
        leave: () => {
            blocked.current = false;
        },
        activate: () => {
            const wasBlocked = blocked.current;
            blocked.current = false;
            return wasBlocked;
        },
    };
};

const useDisclosureTriggerProps = (
    open: boolean,
    onOpenChange: (open: boolean) => void,
    setFocusOnOpen: (focus: boolean) => void,
    activate: () => boolean,
    hover: boolean,
) => {
    const touch = useRef(false);
    return {
        onPointerDown: (event: ReactPointerEvent) => {
            const reopen = activate();
            setFocusOnOpen(false);
            // Without hover a mouse click toggles, exactly like a tap.
            touch.current = !hover || event.pointerType !== 'mouse';
            if (!touch.current && reopen) onOpenChange(true);
        },
        onClick: (event: {detail: number}) => {
            if (event.detail === 0 || touch.current) {
                activate();
                touch.current = false;
                setFocusOnOpen(event.detail === 0);
                onOpenChange(!open);
            }
        },
    };
};

const useNativeHoverBoundary = (
    enabled: boolean,
    anchor: RefObject<HTMLElement | null> | undefined,
    boundaryId: string | undefined,
    cancelClose: () => void,
    scheduleClose: () => void,
) => {
    useEffect(() => {
        if (!enabled || !anchor) return undefined;
        const track = (event: PointerEvent) => {
            if (event.pointerType !== 'mouse') return;
            const rect = anchor.current?.getBoundingClientRect();
            const inside =
                rect &&
                event.clientX >= rect.left &&
                event.clientX <= rect.right &&
                event.clientY >= rect.top &&
                event.clientY <= rect.bottom;
            const boundary = (event.target as Element).closest<HTMLElement>(
                '[data-hover-boundary-id]',
            );
            if (
                inside ||
                anchor.current?.contains(event.target as Node) ||
                (boundaryId && boundary?.dataset.hoverBoundaryId === boundaryId)
            )
                cancelClose();
            else scheduleClose();
        };
        document.addEventListener('pointermove', track);
        return () => document.removeEventListener('pointermove', track);
    }, [enabled, anchor, boundaryId, cancelClose, scheduleClose]);
};

const useDisclosureCloseTimer = (
    onOpenChange: (open: boolean) => void,
    focusBoundaryId?: string,
) => {
    const closeTimerRef = useRef<number | null>(null);
    const boundaries = useRef(new Set<HTMLElement>());

    useEffect(
        () => () => {
            if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
        },
        [],
    );

    const recordBoundary = (node: HTMLElement) => {
        for (const boundary of boundaries.current) {
            if (!boundary.isConnected) boundaries.current.delete(boundary);
        }
        boundaries.current.add(node);
    };

    const cancelClose = () => {
        if (closeTimerRef.current === null) return;
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
    };

    const scheduleClose = () => {
        cancelClose();
        closeTimerRef.current = window.setTimeout(() => {
            closeTimerRef.current = null;
            const activeBoundary = document.activeElement?.closest<HTMLElement>(
                '[data-hover-boundary-id]',
            );
            if (focusBoundaryId && activeBoundary?.dataset.hoverBoundaryId === focusBoundaryId)
                return;
            if (
                [...boundaries.current].some(
                    (node) =>
                        node.isConnected &&
                        (node.contains(document.activeElement) || hasNativeOwnerActivity(node)),
                )
            )
                return;
            onOpenChange(false);
        }, HOVER_DISCLOSURE_CLOSE_DELAY_MS);
    };

    return {recordBoundary, cancelClose, scheduleClose};
};

const createHoverProps = ({
    hover,
    openOnFocus,
    enter,
    onOpenChange,
    setFocusOnOpen,
    recordBoundary,
    cancelClose,
    scheduleClose,
}: {
    hover: boolean;
    openOnFocus: boolean;
    enter: (event?: {clientX: number; clientY: number}) => boolean;
    onOpenChange: (open: boolean) => void;
    setFocusOnOpen: (focus: boolean) => void;
    recordBoundary: (node: HTMLElement) => void;
    cancelClose: () => void;
    scheduleClose: () => void;
}) => ({
    onPointerEnter: (event: ReactPointerEvent) => {
        if (!hover || event.pointerType !== 'mouse' || !enter(event)) return;
        setFocusOnOpen(false);
        recordBoundary(event.currentTarget as HTMLElement);
        cancelClose();
        onOpenChange(true);
    },
    onPointerLeave: (event: ReactPointerEvent) => {
        if (!hover || event.pointerType !== 'mouse') return;
        recordBoundary(event.currentTarget as HTMLElement);
        scheduleClose();
    },
    onFocus: (event: ReactFocusEvent<HTMLElement>) => {
        recordBoundary(event.currentTarget);
        cancelClose();
        if (openOnFocus) onOpenChange(true);
    },
    // A modal sheet owns dismissal after focus leaves its trigger for another document.
    onBlur: () => {
        if (hover) scheduleClose();
    },
});

/**
 * Gives toolbar disclosures one input-aware interaction model:
 * mouse hover opens immediately, touch taps toggle, and keyboard clicks toggle.
 * `hover: false` is for surfaces that take over the screen, such as a filter
 * sheet: they open only on an explicit click or tap, never as the pointer
 * passes over the trigger.
 */
export const useHoverDisclosure = (
    open: boolean,
    onOpenChange: (open: boolean) => void,
    {
        openOnFocus = false,
        focusBoundaryId,
        nativeAnchorRef,
        hover = true,
    }: {
        openOnFocus?: boolean;
        focusBoundaryId?: string;
        nativeAnchorRef?: RefObject<HTMLElement | null>;
        hover?: boolean;
    } = {},
) => {
    const [focusOnOpen, setFocusOnOpen] = useState(false);
    const nativeHover = useRef(false);
    const reentry = useHoverReentryGuard(open);
    const {recordBoundary, cancelClose, scheduleClose} = useDisclosureCloseTimer(
        onOpenChange,
        focusBoundaryId,
    );
    useNativeHoverBoundary(
        open && nativeHover.current && !focusOnOpen,
        nativeAnchorRef,
        focusBoundaryId,
        cancelClose,
        scheduleClose,
    );

    const triggerProps = useDisclosureTriggerProps(
        open,
        onOpenChange,
        setFocusOnOpen,
        reentry.activate,
        hover,
    );
    return {
        focusOnOpen,
        openFromActivation: () => {
            reentry.activate();
            cancelClose();
            setFocusOnOpen(true);
            onOpenChange(!open || nativeHover.current);
            nativeHover.current = false;
        },
        openFromHover: (entered: boolean) => {
            if (!hover) return;
            nativeHover.current = entered;
            if (!entered) {
                reentry.leave();
                scheduleClose();
                return;
            }
            if (!reentry.enter()) return;
            cancelClose();
            setFocusOnOpen(false);
            onOpenChange(true);
        },
        hoverProps: createHoverProps({
            hover,
            openOnFocus,
            enter: reentry.enter,
            onOpenChange,
            setFocusOnOpen,
            recordBoundary,
            cancelClose,
            scheduleClose,
        }),
        triggerProps,
    };
};
