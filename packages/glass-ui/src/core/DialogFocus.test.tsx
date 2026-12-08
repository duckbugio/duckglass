import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Dialog} from './overlays';

afterEach(async () => {
    cleanup();
    if (vi.isFakeTimers()) await vi.runOnlyPendingTimersAsync();
    vi.useRealTimers();
});

describe('Dialog focus ownership', () => {
    it('keeps user focus when onClose changes and restores the opener only on close', async () => {
        vi.useFakeTimers();
        const view = (open: boolean, onClose: () => void) => (
            <>
                <button type="button">Open projects</button>
                <Dialog open={open} onClose={onClose} title="Projects" closeLabel="Close">
                    <input aria-label="Find project" />
                </Dialog>
            </>
        );
        const firstClose = vi.fn();
        const {rerender} = render(view(false, firstClose));
        const opener = screen.getByRole('button', {name: 'Open projects'});
        act(() => opener.focus());
        rerender(view(true, firstClose));
        await act(() => vi.advanceTimersByTimeAsync(32));
        expect(screen.getByRole('dialog')).toBeVisible();
        const input = screen.getByRole('textbox', {name: 'Find project'});
        act(() => input.focus());
        const restore = vi.spyOn(opener, 'focus');
        const latestClose = vi.fn();
        rerender(view(true, latestClose));
        await act(() => vi.advanceTimersByTimeAsync(32));
        expect(input).toHaveFocus();
        expect(restore).not.toHaveBeenCalled();
        fireEvent.keyDown(input, {key: 'Escape'});
        expect(latestClose).toHaveBeenCalledOnce();
        expect(firstClose).not.toHaveBeenCalled();
        rerender(view(false, latestClose));
        expect(opener).toHaveFocus();
        expect(restore).toHaveBeenCalledOnce();
    });

    it('keeps Tab navigation inside the shared modal layer', async () => {
        render(
            <Dialog open onClose={vi.fn()} title="Projects" closeLabel="Close">
                <button type="button">Last project</button>
            </Dialog>,
        );
        const close = screen.getByRole('button', {name: 'Close'});
        const last = screen.getByRole('button', {name: 'Last project'});
        await waitFor(() => expect(close).toHaveFocus());
        fireEvent.keyDown(close, {key: 'Tab', shiftKey: true});
        expect(last).toHaveFocus();
        fireEvent.keyDown(last, {key: 'Tab'});
        expect(close).toHaveFocus();
    });
});
