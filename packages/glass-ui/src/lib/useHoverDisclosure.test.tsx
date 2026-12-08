import {useState} from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {HOVER_DISCLOSURE_CLOSE_DELAY_MS, useHoverDisclosure} from './useHoverDisclosure';

function Disclosure({hover}: {hover?: boolean}) {
    const [open, setOpen] = useState(false);
    const {hoverProps, triggerProps} = useHoverDisclosure(open, setOpen, {hover});
    return (
        <div data-testid="filter" {...hoverProps}>
            <button type="button" {...triggerProps}>
                Assignee
            </button>
            {open ? <p>Options</p> : null}
        </div>
    );
}

const clickWithMouse = (element: HTMLElement) => {
    fireEvent.pointerDown(element, {pointerType: 'mouse'});
    fireEvent.click(element, {detail: 1});
};

describe('useHoverDisclosure', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('opens a hover disclosure as the mouse enters', () => {
        render(<Disclosure />);
        fireEvent.pointerEnter(screen.getByTestId('filter'), {pointerType: 'mouse', clientX: 4});
        expect(screen.getByText('Options')).toBeTruthy();
    });

    it('opens a click-only disclosure on a mouse click, never on hover', () => {
        vi.useFakeTimers();
        render(<Disclosure hover={false} />);
        fireEvent.pointerEnter(screen.getByTestId('filter'), {pointerType: 'mouse', clientX: 4});
        expect(screen.queryByText('Options')).toBeNull();

        clickWithMouse(screen.getByRole('button', {name: 'Assignee'}));
        expect(screen.getByText('Options')).toBeTruthy();

        fireEvent.pointerLeave(screen.getByTestId('filter'), {pointerType: 'mouse'});
        act(() => {
            vi.advanceTimersByTime(HOVER_DISCLOSURE_CLOSE_DELAY_MS * 2);
        });
        expect(screen.getByText('Options')).toBeTruthy();

        clickWithMouse(screen.getByRole('button', {name: 'Assignee'}));
        expect(screen.queryByText('Options')).toBeNull();
    });

    it('keeps a click-only sheet open when its trigger loses focus to a child document', () => {
        vi.useFakeTimers();
        const frame = document.createElement('iframe');
        document.body.append(frame);
        const owner = frame.contentDocument;
        if (!owner) throw new Error('Missing child document');
        const input = owner.createElement('input');
        owner.body.append(input);
        try {
            render(<Disclosure hover={false} />);
            const trigger = screen.getByRole('button', {name: 'Assignee'});
            trigger.focus();
            clickWithMouse(trigger);
            input.focus();
            // WKWebView can report the originating document's blur after child autofocus.
            fireEvent.blur(trigger, {relatedTarget: input});
            act(() => vi.advanceTimersByTime(HOVER_DISCLOSURE_CLOSE_DELAY_MS * 2));
            expect(screen.getByText('Options')).toBeTruthy();
        } finally {
            frame.remove();
        }
    });
});
