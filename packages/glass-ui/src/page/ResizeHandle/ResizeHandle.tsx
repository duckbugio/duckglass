import {
    type KeyboardEvent as ReactKeyboardEvent,
    type PointerEvent as ReactPointerEvent,
    useEffect,
    useRef,
    useState,
} from 'react';
import {flushSync} from 'react-dom';
import './ResizeHandle.scss';

type ResizeHandleProps = {
    value: number;
    minValue: number;
    maxValue: number;
    growDirection: 'left' | 'right';
    ariaLabel: string;
    onValueChange: (nextValue: number) => void;
    onResizingChange: (resizing: boolean) => void;
    resetValue?: number;
    className?: string;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const useTransitionSuppressedChange = ({
    minValue,
    maxValue,
    onValueChange,
    onResizingChange,
}: Pick<ResizeHandleProps, 'minValue' | 'maxValue' | 'onValueChange' | 'onResizingChange'>) => {
    const releaseFrameRef = useRef<number | null>(null);
    const stopReleaseFrame = () => {
        if (releaseFrameRef.current === null) return;
        window.cancelAnimationFrame(releaseFrameRef.current);
        releaseFrameRef.current = null;
    };

    useEffect(() => stopReleaseFrame, []);

    const updateWithoutTransition = (nextValue: number) => {
        stopReleaseFrame();
        flushSync(() => onResizingChange(true));
        onValueChange(clamp(nextValue, minValue, maxValue));
        releaseFrameRef.current = window.requestAnimationFrame(() => {
            releaseFrameRef.current = window.requestAnimationFrame(() => {
                onResizingChange(false);
                releaseFrameRef.current = null;
            });
        });
    };

    return {stopReleaseFrame, updateWithoutTransition};
};

const useResizeInteractions = ({
    value,
    minValue,
    maxValue,
    growDirection,
    onValueChange,
    onResizingChange,
}: ResizeHandleProps) => {
    const dragRef = useRef<{startX: number; startValue: number} | null>(null);
    const [resizing, setResizing] = useState(false);
    const directionMultiplier = growDirection === 'right' ? 1 : -1;
    const {stopReleaseFrame, updateWithoutTransition} = useTransitionSuppressedChange({
        minValue,
        maxValue,
        onValueChange,
        onResizingChange,
    });

    const finishPointerResize = (event?: ReactPointerEvent<HTMLDivElement>) => {
        if (!dragRef.current) return;
        dragRef.current = null;
        if (event?.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
        setResizing(false);
        onResizingChange(false);
    };

    const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        event.preventDefault();
        stopReleaseFrame();
        event.currentTarget.focus({preventScroll: true});
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = {startX: event.clientX, startValue: value};
        setResizing(true);
        onResizingChange(true);
    };

    const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!dragRef.current) return;
        const pointerDelta = event.clientX - dragRef.current.startX;
        onValueChange(
            clamp(
                dragRef.current.startValue + pointerDelta * directionMultiplier,
                minValue,
                maxValue,
            ),
        );
    };

    const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        const step = event.shiftKey ? 24 : 8;
        let nextValue: number | null = null;
        if (event.key === 'ArrowLeft') nextValue = value - step * directionMultiplier;
        if (event.key === 'ArrowRight') nextValue = value + step * directionMultiplier;
        if (event.key === 'Home') nextValue = minValue;
        if (event.key === 'End') nextValue = maxValue;
        if (nextValue === null) return;
        event.preventDefault();
        updateWithoutTransition(nextValue);
    };

    return {
        resizing,
        finishPointerResize,
        handleKeyDown,
        handlePointerDown,
        handlePointerMove,
        updateWithoutTransition,
    };
};

export const ResizeHandle = (props: ResizeHandleProps) => {
    const {value, minValue, maxValue, ariaLabel, resetValue, className} = props;
    const {
        resizing,
        finishPointerResize,
        handleKeyDown,
        handlePointerDown,
        handlePointerMove,
        updateWithoutTransition,
    } = useResizeInteractions(props);

    return (
        <div
            className={['dg-resize-handle', className].filter(Boolean).join(' ')}
            data-resizing={resizing || undefined}
            role="separator"
            aria-label={ariaLabel}
            aria-orientation="vertical"
            aria-valuemin={minValue}
            aria-valuemax={maxValue}
            aria-valuenow={Math.round(value)}
            tabIndex={0}
            onDoubleClick={
                resetValue === undefined ? undefined : () => updateWithoutTransition(resetValue)
            }
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishPointerResize}
            onPointerCancel={finishPointerResize}
            onLostPointerCapture={() => finishPointerResize()}
        />
    );
};
