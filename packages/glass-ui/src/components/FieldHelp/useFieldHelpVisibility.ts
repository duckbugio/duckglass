import {type MouseEvent, useEffect, useRef, useState} from 'react';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';

export const useFieldHelpVisibility = () => {
    const [open, setOpen] = useState(false);
    const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const openAtPointerDown = useRef<boolean | null>(null);
    const show = () => {
        clearTimeout(openTimer.current);
        clearTimeout(closeTimer.current);
        setOpen(true);
    };
    const enter = () => {
        clearTimeout(closeTimer.current);
        clearTimeout(openTimer.current);
        openTimer.current = setTimeout(() => setOpen(true), TOOLTIP_OPEN_DELAY);
    };
    const hide = () => {
        clearTimeout(openTimer.current);
        clearTimeout(closeTimer.current);
        openAtPointerDown.current = null;
        setOpen(false);
    };
    const leave = () => {
        clearTimeout(openTimer.current);
        clearTimeout(closeTimer.current);
        openAtPointerDown.current = null;
        closeTimer.current = setTimeout(() => setOpen(false), 150);
    };
    useEffect(
        () => () => {
            clearTimeout(openTimer.current);
            clearTimeout(closeTimer.current);
        },
        [],
    );
    useEffect(() => {
        if (!open) return undefined;
        // A hovered hint may be open while keyboard focus is elsewhere.
        // Consume Escape before the containing modal handles it.
        const dismiss = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            clearTimeout(openTimer.current);
            clearTimeout(closeTimer.current);
            setOpen(false);
        };
        document.addEventListener('keydown', dismiss, true);
        return () => document.removeEventListener('keydown', dismiss, true);
    }, [open]);
    const onPointerDown = () => {
        // Focus precedes click; the first tap must stay open after focus opens it.
        openAtPointerDown.current = open;
    };
    const onPointerCancel = () => {
        openAtPointerDown.current = null;
    };
    const onClick = (event: MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        event.stopPropagation();
        const next = !(openAtPointerDown.current ?? open);
        hide();
        setOpen(next);
    };
    return {open, show, enter, hide, leave, setOpen, onPointerDown, onPointerCancel, onClick};
};
