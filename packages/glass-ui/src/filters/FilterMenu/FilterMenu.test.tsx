import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';
import {Persons} from '../../lib/icons';
import {FilterMenu} from './FilterMenu';

const renderFilter = () =>
    render(
        <>
            <FilterMenu
                label="Assignee"
                icon={Persons}
                value={[]}
                options={[{value: 'user-1', content: 'Admin'}]}
                onChange={vi.fn()}
            />
            <button type="button">Outside</button>
        </>,
    );

describe('FilterMenu', () => {
    it('opens immediately on mouse hover and closes after leaving the disclosure', () => {
        vi.useFakeTimers();
        const {container} = renderFilter();
        const details = container.querySelector('details');

        fireEvent.pointerEnter(details as HTMLElement, {pointerType: 'mouse'});
        expect(details).toHaveAttribute('open');

        fireEvent.pointerLeave(details as HTMLElement, {pointerType: 'mouse'});
        act(() => vi.advanceTimersByTime(100));
        expect(details).not.toHaveAttribute('open');
        vi.useRealTimers();
    });

    it('ignores touch hover', () => {
        const {container} = renderFilter();
        const details = container.querySelector('details');

        fireEvent.pointerEnter(details as HTMLElement, {pointerType: 'touch'});

        expect(details).not.toHaveAttribute('open');
    });

    it('waits for a completed touch tap instead of opening at the start of a pan', () => {
        const {container} = renderFilter();
        const trigger = container.querySelector('summary') as HTMLElement;
        fireEvent.pointerDown(trigger, {pointerType: 'touch'});
        expect(container.querySelector('details')).not.toHaveAttribute('open');
        fireEvent.pointerCancel(trigger, {pointerType: 'touch'});
        expect(container.querySelector('details')).not.toHaveAttribute('open');
        fireEvent.pointerDown(trigger, {pointerType: 'touch'});
        fireEvent.click(trigger, {detail: 1});
        expect(container.querySelector('details')).toHaveAttribute('open');
    });

    it('closes when the user clicks outside', () => {
        const {container} = renderFilter();
        const details = container.querySelector('details');
        const summary = container.querySelector('summary');
        expect(details).not.toBeNull();
        expect(summary).not.toBeNull();

        fireEvent.click(summary as HTMLElement);
        expect(details).toHaveAttribute('open');

        fireEvent.pointerDown(screen.getByRole('button', {name: 'Outside'}));
        expect(details).not.toHaveAttribute('open');
    });

    it('closes on Escape and returns focus to the trigger', () => {
        const {container} = renderFilter();
        const details = container.querySelector('details');
        const summary = container.querySelector('summary');

        fireEvent.click(summary as HTMLElement);
        fireEvent.keyDown(document, {key: 'Escape'});

        expect(details).not.toHaveAttribute('open');
        expect(summary).toHaveFocus();
    });
});

it('keeps keyboard focus on hover and restores it on Escape before another mouse opening', async () => {
    const user = userEvent.setup();
    const {container} = renderFilter();
    const summary = container.querySelector('summary') as HTMLElement;
    summary.focus();
    fireEvent.click(summary, {detail: 0});
    await waitFor(() => expect(screen.getByRole('checkbox')).toHaveFocus());
    fireEvent.pointerLeave(container.querySelector('details') as HTMLElement, {
        pointerType: 'mouse',
    });
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(screen.getByRole('checkbox')).toHaveFocus();
    expect(container.querySelector('details')).toHaveAttribute('open');
    await user.keyboard('{Escape}');
    expect(summary).toHaveFocus();
    const outside = screen.getByRole('button', {name: 'Outside'});
    outside.focus();
    fireEvent.pointerEnter(container.querySelector('details') as HTMLElement, {
        pointerType: 'mouse',
    });
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(outside).toHaveFocus();
});
