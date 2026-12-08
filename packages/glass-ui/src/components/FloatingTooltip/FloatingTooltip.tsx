import {type ReactNode, type RefObject, useId, useRef} from 'react';
import {createPortal} from 'react-dom';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {useOverlayLayer} from '../../core/useOverlayLayer';
import {usePresentationDocument} from '../../native/NativePresentation';
import {useTooltipPosition, useTooltipVisibility} from './useFloatingTooltip';
import {useNativeTooltipOwner, useTooltipAnchor} from './useNativeTooltipOwner';
import './FloatingTooltip.scss';

export type FloatingTooltipProps = {
    content: ReactNode | ((anchor: HTMLElement | null) => ReactNode);
    anchorSelector?: string;
    children: ReactNode;
    className?: string;
    triggerClassName?: string;
    contentClassName?: string;
    contentClassBase?: string;
    placement?: 'auto' | 'left' | 'right' | 'bottom';
    openDelay?: number;
};

const contentClasses = (
    base: string,
    open: boolean,
    below: boolean,
    left: boolean,
    extra?: string,
) =>
    [
        'dg-floating-tooltip__content',
        base,
        open && 'dg-floating-tooltip__content--open',
        open && `${base}--open`,
        below && 'dg-floating-tooltip__content--below',
        below && `${base}--below`,
        left && 'dg-floating-tooltip__content--left',
        left && `${base}--left`,
        extra,
    ]
        .filter(Boolean)
        .join(' ');

const useTooltipLayer = (
    open: boolean,
    hide: () => void,
    anchorRef: RefObject<HTMLElement | null>,
    tooltipRef: RefObject<HTMLElement | null>,
) => {
    // Tooltips occlude native siblings without taking focus or becoming an Escape owner.
    useOverlayLayer({
        open,
        onClose: hide,
        ref: tooltipRef,
        anchor: anchorRef.current,
        passive: true,
    });
};

const tooltipDocument = (trigger: HTMLElement | null, fallback: Document) =>
    trigger?.ownerDocument ?? fallback;

export const FloatingTooltip = ({
    content,
    anchorSelector,
    children,
    className,
    triggerClassName,
    contentClassName,
    contentClassBase = 'dg-floating-tooltip__content',
    placement = 'auto',
    openDelay = TOOLTIP_OPEN_DELAY,
}: FloatingTooltipProps) => {
    const id = useId();
    const triggerRef = useRef<HTMLSpanElement>(null);
    const tooltipRef = useRef<HTMLSpanElement>(null);
    const {open, show, hide, onFocus, onKeyDown} = useTooltipVisibility(openDelay, triggerRef);
    const {anchorRef, selectAnchor} = useTooltipAnchor(anchorSelector, triggerRef, hide);
    const visible = useNativeTooltipOwner(open, hide, anchorRef, triggerRef);
    const position = useTooltipPosition(visible, placement, anchorRef, tooltipRef);
    const presentationDocument = usePresentationDocument();
    const owner = tooltipDocument(triggerRef.current, presentationDocument);
    useTooltipLayer(visible && position !== null, hide, anchorRef, tooltipRef);

    return (
        <span className={['dg-floating-tooltip', className].filter(Boolean).join(' ')}>
            <span
                ref={triggerRef}
                className={['dg-floating-tooltip__trigger', triggerClassName]
                    .filter(Boolean)
                    .join(' ')}
                aria-describedby={visible ? id : undefined}
                onPointerMove={(event) => {
                    if (event.pointerType !== 'mouse') return;
                    if (event.buttons !== 0) {
                        hide();
                        return;
                    }
                    if (selectAnchor(event.target, event.currentTarget)) show();
                }}
                onMouseLeave={hide}
                onPointerDown={hide}
                onFocus={(event) => {
                    if (selectAnchor(event.target, event.currentTarget)) onFocus(event);
                }}
                onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) hide();
                }}
                onKeyDown={onKeyDown}
            >
                {children}
            </span>
            {!visible || typeof document === 'undefined'
                ? null
                : createPortal(
                      <span
                          ref={tooltipRef}
                          id={id}
                          role="tooltip"
                          aria-hidden={!open}
                          className={contentClasses(
                              contentClassBase,
                              open,
                              position?.below ?? false,
                              placement === 'left',
                              contentClassName,
                          )}
                          style={{
                              left: position?.left,
                              top: position?.top,
                              visibility: position ? undefined : 'hidden',
                          }}
                      >
                          {typeof content === 'function' ? content(anchorRef.current) : content}
                      </span>,
                      owner.body,
                  )}
        </span>
    );
};
