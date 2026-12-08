import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';
import {HelpButton} from './HelpButton';

const nativeControl = vi.hoisted(() => vi.fn(() => ({})));
vi.mock('../../native/useNativeGlassControl', () => ({useNativeGlassControl: nativeControl}));

describe('workspace help', () => {
    it('cancels pending autofocus when closed before the next frame', () => {
        const frames = new Map<number, FrameRequestCallback>();
        let frameId = 0;
        const request = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
            frames.set(++frameId, callback);
            return frameId;
        });
        const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
            frames.delete(id);
        });
        try {
            render(<HelpButton title="Guide">Instructions</HelpButton>);
            const trigger = screen.getByRole('button', {name: 'Guide'});
            trigger.focus();
            fireEvent.click(trigger);
            expect(frames.size).toBeGreaterThan(0);
            fireEvent.keyDown(document, {key: 'Escape'});
            act(() => {
                for (const callback of frames.values()) callback(0);
                frames.clear();
            });
            expect(screen.queryByRole('dialog')).toBeNull();
            expect(trigger).toHaveFocus();
            expect(cancel).toHaveBeenCalled();
        } finally {
            request.mockRestore();
            cancel.mockRestore();
        }
    });

    it('opens on demand, keeps keyboard focus in the dialog and returns it on Escape', async () => {
        const user = userEvent.setup();
        render(
            <HelpButton title="Article guide" summary="Team instructions">
                <p>Write an article, then save it.</p>
                <a href="/sources">Sources</a>
            </HelpButton>,
        );
        const trigger = screen.getByRole('button', {name: 'Article guide'});
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(screen.queryByText('Write an article, then save it.')).toBeNull();
        await user.click(trigger);
        expect(screen.getByRole('dialog', {name: 'Article guide'})).toBeVisible();
        const close = screen.getByRole('button', {name: /Close|Закрыть/});
        await waitFor(() => expect(close).toHaveFocus());
        await user.tab({shift: true});
        expect(screen.getByRole('link', {name: 'Sources'})).toHaveFocus();
        await user.tab();
        expect(close).toHaveFocus();
        await user.keyboard('{Escape}');
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(trigger).toHaveFocus();
    });
});

it('keeps toolbar help icon-only with an accessible name', () => {
    render(
        <HelpButton title="Memory guide" toolbar>
            Help
        </HelpButton>,
    );
    const trigger = screen.getByRole('button', {name: 'Memory guide'});
    expect(trigger).toHaveTextContent('');
    expect(trigger.querySelector('svg')).not.toBeNull();
    expect(trigger.querySelector('svg circle')).toBeNull();
    expect(trigger).toHaveClass('dg-ui-icon-button');
    expect(nativeControl).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({label: 'Memory guide', symbol: 'questionmark', compact: true}),
    );
});
