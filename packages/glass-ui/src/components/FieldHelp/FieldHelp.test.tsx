import {act, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {FieldHelp} from './FieldHelp';
import {t} from '../../intl';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';

afterEach(() => vi.useRealTimers());

describe('FieldHelp', () => {
    it('opens on focus or tap, describes its trigger, and consumes Escape without closing a parent dialog', () => {
        const onParentKey = vi.fn();
        render(
            <div onKeyDown={onParentKey}>
                <FieldHelp title="Model" description="Choose a model for this role." />
            </div>,
        );
        const trigger = screen.getByRole('button', {name: t('common.helpFor', {field: 'Model'})});
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
        fireEvent.focus(trigger);
        expect(trigger).toHaveAttribute('aria-describedby', screen.getByRole('tooltip').id);
        fireEvent.keyDown(trigger, {key: 'Escape'});
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
        expect(onParentKey).not.toHaveBeenCalled();
        fireEvent.click(trigger);
        expect(screen.getByRole('tooltip')).toHaveTextContent('Choose a model for this role.');
        fireEvent.blur(trigger);
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('allows the pointer to cross into the help content without flickering closed', () => {
        vi.useFakeTimers();
        render(<FieldHelp title="Model" description="Model details" />);
        const trigger = screen.getByRole('button');
        fireEvent.mouseEnter(trigger);
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
        act(() => vi.advanceTimersByTime(TOOLTIP_OPEN_DELAY));
        const tooltip = screen.getByRole('tooltip');
        fireEvent.mouseLeave(trigger);
        fireEvent.mouseEnter(tooltip);
        act(() => vi.advanceTimersByTime(200));
        expect(tooltip).toBeInTheDocument();
        fireEvent.mouseLeave(tooltip);
        act(() => vi.advanceTimersByTime(200));
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('does not toggle a containing disclosure when its help is clicked', () => {
        render(
            <details>
                <summary>
                    Settings <FieldHelp title="Settings" description="Details" />
                </summary>
                <p>Form</p>
            </details>,
        );
        fireEvent.click(screen.getByRole('button'));
        expect(screen.getByText('Form').closest('details')).not.toHaveAttribute('open');
        expect(screen.getByRole('tooltip')).toHaveTextContent('Details');
    });

    it('dismisses a hovered hint with Escape even when keyboard focus is elsewhere', () => {
        vi.useFakeTimers();
        const onKey = vi.fn();
        render(
            <div onKeyDown={onKey}>
                <input aria-label="Name" />
                <FieldHelp description="Help" />
            </div>,
        );
        fireEvent.mouseEnter(screen.getByRole('button'));
        act(() => vi.advanceTimersByTime(TOOLTIP_OPEN_DELAY));
        fireEvent.keyDown(screen.getByRole('textbox'), {key: 'Escape'});
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
        expect(onKey).not.toHaveBeenCalled();
    });

    it('cancels brief hovers and pending timers on unmount', () => {
        vi.useFakeTimers();
        const {unmount} = render(<FieldHelp description="Help" />);
        const trigger = screen.getByRole('button');
        fireEvent.mouseEnter(trigger);
        act(() => vi.advanceTimersByTime(TOOLTIP_OPEN_DELAY - 1));
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
        fireEvent.mouseLeave(trigger);
        act(() => vi.advanceTimersByTime(TOOLTIP_OPEN_DELAY));
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
        fireEvent.mouseEnter(trigger);
        unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('stays open after pointer focus on the first tap and closes on the second tap', () => {
        render(<FieldHelp description="Help" />);
        const trigger = screen.getByRole('button');
        fireEvent.pointerDown(trigger);
        fireEvent.focus(trigger);
        fireEvent.click(trigger);
        expect(screen.getByRole('tooltip')).toHaveTextContent('Help');
        fireEvent.pointerDown(trigger);
        fireEvent.click(trigger);
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
});
