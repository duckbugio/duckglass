import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import {ResizeHandle} from './ResizeHandle';

const renderHandle = (growDirection: 'left' | 'right', value = 280) => {
    const onValueChange = vi.fn();
    const onResizingChange = vi.fn();

    render(
        <ResizeHandle
            value={value}
            minValue={240}
            maxValue={400}
            resetValue={264}
            growDirection={growDirection}
            ariaLabel="Resize sidebar"
            className="consumer-resize-handle"
            onValueChange={onValueChange}
            onResizingChange={onResizingChange}
        />,
    );

    return {handle: screen.getByRole('separator'), onValueChange, onResizingChange};
};

describe('ResizeHandle', () => {
    it('uses the shared visual class together with the consumer positioning class', () => {
        const {handle} = renderHandle('right');

        expect(handle).toHaveClass('dg-resize-handle', 'consumer-resize-handle');
        expect(handle).toHaveAttribute('aria-valuemin', '240');
        expect(handle).toHaveAttribute('aria-valuemax', '400');
        expect(handle).toHaveAttribute('aria-valuenow', '280');
    });

    it('grows a left-side panel in the physical arrow direction', () => {
        const {handle, onValueChange} = renderHandle('right');

        fireEvent.keyDown(handle, {key: 'ArrowRight'});

        expect(onValueChange).toHaveBeenCalledWith(288);
    });

    it('inverts the physical arrow direction for a right-side panel', () => {
        const {handle, onValueChange} = renderHandle('left');

        fireEvent.keyDown(handle, {key: 'ArrowLeft', shiftKey: true});

        expect(onValueChange).toHaveBeenCalledWith(304);
    });

    it('clamps keyboard changes and restores the default on double click', () => {
        const {handle, onValueChange, onResizingChange} = renderHandle('left', 396);

        fireEvent.keyDown(handle, {key: 'ArrowLeft'});
        fireEvent.doubleClick(handle);

        expect(onValueChange).toHaveBeenNthCalledWith(1, 400);
        expect(onValueChange).toHaveBeenNthCalledWith(2, 264);
        expect(onResizingChange).toHaveBeenCalledWith(true);
    });
});
