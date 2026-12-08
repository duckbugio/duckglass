import {
    type FocusEvent,
    type KeyboardEvent,
    type RefObject,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import {avoidNativeControls} from './avoidNativeControls';

export type FloatingTooltipPosition = {left: number; top: number; below: boolean};

const calculateTooltipPosition = (
    triggerRect: DOMRect,
    tooltipRect: Pick<DOMRect, 'width' | 'height'>,
    placement: 'auto' | 'left' | 'right' | 'bottom',
    view: Window,
): FloatingTooltipPosition => {
    const viewportInset = 8;
    const gap = 9;
    if (placement === 'left' || placement === 'right') {
        const centeredTop = triggerRect.top + triggerRect.height / 2 - tooltipRect.height / 2;
        return {
            left:
                placement === 'left'
                    ? Math.max(viewportInset, triggerRect.left - tooltipRect.width - gap)
                    : Math.min(
                          triggerRect.right + gap,
                          view.innerWidth - tooltipRect.width - viewportInset,
                      ),
            top: Math.min(
                Math.max(viewportInset, centeredTop),
                view.innerHeight - tooltipRect.height - viewportInset,
            ),
            below: false,
        };
    }
    const below =
        placement === 'bottom' || triggerRect.top - tooltipRect.height - gap < viewportInset;
    const idealLeft = triggerRect.left + triggerRect.width / 2 - tooltipRect.width / 2;
    const maxLeft = Math.max(viewportInset, view.innerWidth - tooltipRect.width - viewportInset);
    return {
        left: Math.min(Math.max(viewportInset, idealLeft), maxLeft),
        top: below ? triggerRect.bottom + gap : triggerRect.top - tooltipRect.height - gap,
        below,
    };
};

// Only the tooltip being requested owns global listeners, independent of list size.
let dismissActiveTooltip: (() => void) | undefined;

export const useTooltipVisibility = (
    openDelay: number,
    triggerRef: RefObject<HTMLElement | null>,
) => {
    const cleanupRef = useRef<(() => void) | null>(null);
    const [open, setOpen] = useState(false);
    const hide = useCallback(() => {
        cleanupRef.current?.();
        cleanupRef.current = null;
        setOpen(false);
    }, []);
    const show = (delay = openDelay) => {
        if (cleanupRef.current) return;
        const view = triggerRef.current?.ownerDocument.defaultView ?? window;
        dismissActiveTooltip?.();
        dismissActiveTooltip = hide;
        const onEscape = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'Escape') hide();
        };
        const timer = view.setTimeout(() => setOpen(true), delay);
        view.addEventListener('scroll', hide, {capture: true, passive: true});
        view.addEventListener('keydown', onEscape);
        cleanupRef.current = () => {
            view.clearTimeout(timer);
            view.removeEventListener('scroll', hide, true);
            view.removeEventListener('keydown', onEscape);
            if (dismissActiveTooltip === hide) dismissActiveTooltip = undefined;
        };
        if (delay === 0) setOpen(true);
    };
    const onFocus = (event: FocusEvent<HTMLSpanElement>) => {
        if (event.target.matches(':focus-visible')) show(0);
    };
    const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
        if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') hide();
    };
    useEffect(() => () => cleanupRef.current?.(), []);
    return {open, show, hide, onFocus, onKeyDown};
};

export const useTooltipPosition = (
    open: boolean,
    placement: 'auto' | 'left' | 'right' | 'bottom',
    triggerRef: RefObject<HTMLElement | null>,
    tooltipRef: RefObject<HTMLSpanElement | null>,
) => {
    const [position, setPosition] = useState<FloatingTooltipPosition | null>(null);
    useLayoutEffect(() => {
        if (!open || !triggerRef.current || !tooltipRef.current) {
            setPosition(null);
            return undefined;
        }
        const trigger = triggerRef.current;
        const tooltip = tooltipRef.current;
        const owner = trigger.ownerDocument;
        const view = owner.defaultView ?? window;
        const update = () => {
            const bounds = trigger.getBoundingClientRect();
            const size = {width: tooltip.offsetWidth, height: tooltip.offsetHeight};
            const preferred = calculateTooltipPosition(bounds, size, placement, view);
            const obstacles = [
                ...owner.querySelectorAll(
                    '[data-native-glass-active="true"], [data-native-glass-obscured]',
                ),
            ]
                .map((node) => node.getBoundingClientRect())
                .filter((rect) => rect.width > 0 && rect.height > 0);
            const resolved = avoidNativeControls(preferred, size, obstacles, {
                width: view.innerWidth,
                height: view.innerHeight,
            });
            setPosition({...resolved, below: resolved.top >= bounds.bottom});
        };
        update();
        const observer = new ResizeObserver(update);
        observer.observe(trigger);
        observer.observe(tooltip);
        view.addEventListener('resize', update);
        return () => {
            observer.disconnect();
            view.removeEventListener('resize', update);
        };
    }, [open, placement, tooltipRef, triggerRef]);
    return position;
};
