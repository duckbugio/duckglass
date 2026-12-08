import {isElement} from './dom/guards';
import {useEffect, useRef} from 'react';

export const HOVER_BOUNDARY_CLOSE_DELAY_MS = 150;

const boundaryIdFor = (target: EventTarget | null): string | null => {
    if (!isElement(target)) return null;
    return target.closest<HTMLElement>('[data-hover-boundary-id]')?.dataset.hoverBoundaryId ?? null;
};

export const useHoverBoundaryClose = (
    open: boolean,
    boundaryId: string | undefined,
    onClose: () => void,
) => {
    const timerRef = useRef<number | null>(null);

    useEffect(() => {
        if (!open || !boundaryId) return undefined;
        const cancel = () => {
            if (timerRef.current === null) return;
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
        };
        const schedule = () => {
            if (timerRef.current !== null) return;
            timerRef.current = window.setTimeout(() => {
                onClose();
                timerRef.current = null;
            }, HOVER_BOUNDARY_CLOSE_DELAY_MS);
        };
        const onPointerOver = (event: PointerEvent) => {
            if (event.pointerType !== 'mouse') return;
            if (boundaryIdFor(event.target) === boundaryId) cancel();
            else schedule();
        };
        const onPointerOut = (event: PointerEvent) => {
            if (event.pointerType === 'mouse' && event.relatedTarget === null) schedule();
        };
        const onFocusIn = (event: FocusEvent) => {
            if (boundaryIdFor(event.target) === boundaryId) cancel();
            else onClose();
        };

        document.addEventListener('pointerover', onPointerOver);
        document.addEventListener('pointerout', onPointerOut);
        document.addEventListener('focusin', onFocusIn);
        return () => {
            cancel();
            document.removeEventListener('pointerover', onPointerOver);
            document.removeEventListener('pointerout', onPointerOut);
            document.removeEventListener('focusin', onFocusIn);
        };
    }, [boundaryId, onClose, open]);
};
