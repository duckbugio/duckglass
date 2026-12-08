import {act, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {DropdownMenu} from './DropdownMenu';

const pointer = (element: Element, type: string, pointerType = 'mouse') => {
    fireEvent(element, Object.assign(new Event(type, {bubbles: true}), {pointerType}));
};
const setup = () =>
    render(
        <DropdownMenu
            openOnHover
            items={[{text: 'Create task'}]}
            renderSwitcher={(props) => (
                <button {...props} type="button">
                    Actions
                </button>
            )}
        />,
    );

describe('hover dropdown', () => {
    afterEach(() => vi.useRealTimers());

    it('opens on hover and stays open while crossing into the menu', () => {
        vi.useFakeTimers();
        setup();
        const trigger = screen.getByRole('button', {name: 'Actions'});
        pointer(trigger, 'pointerover');
        expect(screen.getByText('Create task')).toBeInTheDocument();
        pointer(trigger, 'pointerout');
        pointer(screen.getByText('Create task'), 'pointerover');
        act(() => vi.advanceTimersByTime(150));
        expect(screen.getByText('Create task')).toBeInTheDocument();
        pointer(screen.getByText('Create task'), 'pointerout');
        act(() => vi.advanceTimersByTime(150));
        expect(screen.queryByText('Create task')).not.toBeInTheDocument();
    });

    it('toggles with touch and closes with Escape', () => {
        setup();
        const trigger = screen.getByRole('button', {name: 'Actions'});
        pointer(trigger, 'pointerdown', 'touch');
        fireEvent.click(trigger);
        expect(screen.getByText('Create task')).toBeInTheDocument();
        fireEvent.click(trigger);
        expect(screen.queryByText('Create task')).not.toBeInTheDocument();
        fireEvent.keyDown(trigger, {key: 'Enter'});
        expect(screen.getByText('Create task')).toBeInTheDocument();
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(screen.queryByText('Create task')).not.toBeInTheDocument();
    });
});

describe('click dropdown with mouse-leave dismissal', () => {
    afterEach(() => vi.useRealTimers());

    it('stays open when moving to the popup and closes after leaving both surfaces', () => {
        vi.useFakeTimers();
        render(
            <DropdownMenu
                closeOnMouseLeave
                items={[{text: 'Refresh status'}]}
                renderSwitcher={(props) => (
                    <button {...props} type="button">
                        Actions
                    </button>
                )}
            />,
        );

        const trigger = screen.getByRole('button', {name: 'Actions'});
        fireEvent.click(trigger);
        const item = screen.getByText('Refresh status');
        pointer(trigger, 'pointerover');
        pointer(item, 'pointerover');
        act(() => vi.advanceTimersByTime(150));
        expect(item).toBeInTheDocument();

        pointer(document.body, 'pointerover');
        act(() => vi.advanceTimersByTime(150));
        expect(screen.queryByText('Refresh status')).not.toBeInTheDocument();
    });
});
