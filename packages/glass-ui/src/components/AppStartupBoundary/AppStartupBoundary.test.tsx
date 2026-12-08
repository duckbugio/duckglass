import {act, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {AppStartupBoundary, type AppStartupBoundaryProps} from './AppStartupBoundary';

const setup = (props: Partial<AppStartupBoundaryProps> = {}) => {
    const onReady = vi.fn();
    const view = render(
        <AppStartupBoundary ready onReady={onReady} {...props}>
            {props.children ?? <button>Projects</button>}
        </AppStartupBoundary>,
    );
    const rerender = (next: Partial<AppStartupBoundaryProps>) =>
        view.rerender(
            <AppStartupBoundary ready onReady={onReady} {...props} {...next}>
                {next.children ?? props.children ?? <button>Projects</button>}
            </AppStartupBoundary>,
        );
    return {...view, rerender, onReady};
};

afterEach(() => vi.useRealTimers());

describe('AppStartupBoundary', () => {
    it('reveals a local page while unrelated loads are still pending', async () => {
        setup({pending: 1, ignorePending: true});
        await waitFor(() => expect(screen.getByRole('button', {name: 'Projects'})).toBeVisible());
    });

    it('covers the whole viewport and makes mounted navigation inaccessible during startup', () => {
        const {container} = setup({ready: false});
        expect(screen.getByRole('status').closest('.dg-startup-splash')?.parentElement).toBe(
            document.body,
        );
        expect(container.querySelector('.dg-startup-content')).toHaveAttribute('inert');
        expect(screen.queryByRole('button', {name: 'Projects'})).not.toBeInTheDocument();
    });

    it('waits for the pending first loads before revealing the complete page', async () => {
        const {rerender, onReady} = setup({pending: 2});
        rerender({pending: 1});
        await act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
        expect(screen.getByRole('status')).toBeInTheDocument();
        expect(onReady).not.toHaveBeenCalled();
        rerender({pending: 0});
        await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
        expect(screen.getByRole('button', {name: 'Projects'})).toBeVisible();
        await waitFor(() => expect(onReady).toHaveBeenCalledOnce());
    });

    it('does not bring back the splash for later loads', async () => {
        const {rerender} = setup({pending: 0});
        await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
        rerender({pending: 3});
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('shows the app indicator and offers its recovery action after the delay', () => {
        vi.useFakeTimers();
        setup({
            ready: false,
            indicator: <span role="status">Starting</span>,
            recoveryAction: <button>Network settings</button>,
            recoveryDelay: 1_000,
        });
        expect(screen.getByRole('status')).toHaveTextContent('Starting');
        expect(screen.queryByRole('button', {name: 'Network settings'})).toBeNull();
        act(() => vi.advanceTimersByTime(1_000));
        expect(screen.getByRole('button', {name: 'Network settings'})).toBeInTheDocument();
    });
});
