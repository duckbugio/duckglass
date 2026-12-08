import {useCallback, useEffect, useRef} from 'react';
import type {RefObject} from 'react';
import type {PrepareDropdownMenuGesture} from '../../core/DropdownMenu';

const LONG_PRESS_MS = 500;
const MOVE_TOLERANCE_PX = 8;

const visibleRowBounds = (row: HTMLElement) => {
    const bounds = row.getBoundingClientRect();
    const clip = row
        .closest('[data-native-clip], .org-chat__thread-scroll')
        ?.getBoundingClientRect();
    const top = Math.max(bounds.top, clip?.top ?? 0, 0);
    const bottom = Math.min(bounds.bottom, clip?.bottom ?? innerHeight, innerHeight);
    return bounds.width > 0 && bottom > top
        ? {x: bounds.x, y: top, width: bounds.width, height: bottom - top}
        : null;
};

type RowEvent = {currentTarget: HTMLElement; preventDefault: () => void};
type TouchPoints = {length: number; 0?: {clientX: number; clientY: number}};

export const useRowLongPress = (
    canManage: boolean,
    menuGestureRef: RefObject<PrepareDropdownMenuGesture | null>,
    openMenu: (row: HTMLElement) => void,
) => {
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const start = useRef({x: 0, y: 0});
    const disarm = useRef<(() => void) | null>(null);
    const usedNativeGesture = useRef(false);
    const suppressClick = useRef(false);

    const cancel = useCallback(() => {
        if (timer.current !== null) clearTimeout(timer.current);
        timer.current = null;
        disarm.current?.();
        disarm.current = null;
    }, []);
    useEffect(() => cancel, [cancel]);

    return {
        pointerDown: (event: {pointerType: string; button: number}) => {
            if (event.pointerType === 'mouse') {
                usedNativeGesture.current = false;
                if (event.button === 0) suppressClick.current = false;
            }
        },
        suppressSelection: (event: Pick<Event, 'preventDefault'>) => {
            if (!suppressClick.current) return false;
            event.preventDefault();
            suppressClick.current = false;
            return true;
        },
        contextMenu: (event: RowEvent) => {
            if (!canManage) return;
            event.preventDefault();
            if (usedNativeGesture.current) return;
            cancel();
            suppressClick.current = true;
            openMenu(event.currentTarget);
        },
        touchStart: (event: {touches: TouchPoints; currentTarget: HTMLElement}) => {
            cancel();
            usedNativeGesture.current = false;
            suppressClick.current = false;
            if (!canManage || event.touches.length !== 1 || !event.touches[0]) return;
            const touch = event.touches[0];
            start.current = {x: touch.clientX, y: touch.clientY};
            const row = event.currentTarget;
            const prepare = menuGestureRef.current;
            const bounds = prepare && visibleRowBounds(row);
            if (prepare && bounds) {
                usedNativeGesture.current = true;
                disarm.current = prepare(bounds, row);
                return;
            }
            timer.current = setTimeout(() => {
                timer.current = null;
                suppressClick.current = true;
                openMenu(row);
            }, LONG_PRESS_MS);
        },
        touchMove: (event: {touches: TouchPoints}) => {
            const touch = event.touches[0];
            if (
                event.touches.length !== 1 ||
                !touch ||
                Math.abs(touch.clientX - start.current.x) > MOVE_TOLERANCE_PX ||
                Math.abs(touch.clientY - start.current.y) > MOVE_TOLERANCE_PX
            )
                cancel();
        },
        cancel,
    };
};
