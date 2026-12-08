import {act, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Tooltip} from './overlays';

describe('Tooltip', () => {
    afterEach(() => vi.useRealTimers());

    it('escapes clipping containers and dismisses with Escape', () => {
        vi.useFakeTimers();
        const {container} = render(
            <div style={{overflow: 'hidden'}}>
                <Tooltip content="Detected at a specific date" openDelay={0}>
                    <button type="button">Date</button>
                </Tooltip>
            </div>,
        );
        act(() => screen.getByRole('button', {name: 'Date'}).focus());
        act(() => vi.advanceTimersByTime(0));
        const tooltip = screen.getByRole('tooltip');
        expect(tooltip.parentElement).toBe(document.body);
        expect(container.contains(tooltip)).toBe(false);
        expect(tooltip).toHaveStyle({position: 'fixed', left: '8px'});
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
    it('keeps interactive details open across the anchor and popup, then dismisses outside', () => {
        vi.useFakeTimers();
        const retry = vi.fn();
        render(
            <>
                <Tooltip
                    interactiveLabel="Daily activity"
                    openDelay={0}
                    content={<button onClick={retry}>Retry</button>}
                >
                    <button>Date</button>
                </Tooltip>
                <button>Outside</button>
            </>,
        );
        const anchor = screen.getByRole('button', {name: 'Date'});
        fireEvent.focus(anchor);
        act(() => vi.advanceTimersByTime(0));
        const popup = screen.getByRole('dialog', {name: 'Daily activity'});
        expect(popup).toHaveClass('dg-tooltip--interactive');
        const button = screen.getByRole('button', {name: 'Retry'});
        fireEvent.blur(anchor, {relatedTarget: button});
        fireEvent.focus(button);
        act(() => vi.advanceTimersByTime(100));
        expect(popup).toBeInTheDocument();
        fireEvent.click(button);
        expect(retry).toHaveBeenCalledOnce();
        fireEvent.pointerDown(screen.getByRole('button', {name: 'Outside'}));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    it('keeps a hover popup open when resized content transfers the pointer back to its anchor', () => {
        vi.useFakeTimers();
        const {rerender} = render(
            <Tooltip interactiveLabel="Daily activity" content="Loading" openDelay={0}>
                <button>Date</button>
            </Tooltip>,
        );
        const anchor = screen.getByRole('button', {name: 'Date'});
        fireEvent.mouseEnter(anchor);
        act(() => vi.advanceTimersByTime(0));
        let popup = screen.getByRole('dialog');
        fireEvent.mouseLeave(anchor, {relatedTarget: popup});
        act(() => vi.advanceTimersByTime(100));
        expect(popup).toBeInTheDocument();
        rerender(
            <Tooltip interactiveLabel="Daily activity" content="Loaded authors" openDelay={0}>
                <button>Date</button>
            </Tooltip>,
        );
        popup = screen.getByRole('dialog');
        fireEvent.mouseLeave(popup, {relatedTarget: anchor});
        act(() => vi.advanceTimersByTime(100));
        expect(screen.getByRole('dialog')).toHaveTextContent('Loaded authors');
        fireEvent.mouseLeave(anchor, {relatedTarget: document.body});
        act(() => vi.advanceTimersByTime(100));
        expect(screen.queryByRole('dialog')).toBeNull();
    });
    it('ignores a stale close timer when the pointer is still over the anchor', () => {
        vi.useFakeTimers();
        render(
            <Tooltip interactiveLabel="Daily activity" content="Authors" openDelay={0}>
                <button>Date</button>
            </Tooltip>,
        );
        const anchor = screen.getByRole('button', {name: 'Date'});
        const wrapper = anchor.closest('.dg-tooltip-anchor');
        if (!wrapper) throw new Error('Missing tooltip anchor');
        const matches = vi.spyOn(wrapper, 'matches').mockReturnValue(true);
        fireEvent.mouseEnter(anchor);
        act(() => vi.advanceTimersByTime(0));
        fireEvent.mouseLeave(anchor);
        act(() => vi.advanceTimersByTime(100));
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        matches.mockReturnValue(false);
        fireEvent.mouseLeave(anchor);
        act(() => vi.advanceTimersByTime(100));
        expect(screen.queryByRole('dialog')).toBeNull();
        matches.mockRestore();
    });
});
