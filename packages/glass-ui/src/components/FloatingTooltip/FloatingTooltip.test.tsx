import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {createPortal} from 'react-dom';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {FloatingTooltip} from './FloatingTooltip';

const move = (element: Element) => fireEvent.pointerMove(element, {pointerType: 'mouse'});
const advance = () => act(() => vi.advanceTimersByTime(500));

it('renders delegated child-document help beside its anchor and dismisses on child Escape', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const owner = frame.contentDocument;
    if (!owner) throw new Error('Missing child document');
    const view = render(
        createPortal(
            <FloatingTooltip
                anchorSelector="[data-item]"
                content={(anchor) => anchor?.dataset.item}
                openDelay={0}
            >
                <button data-item="Child help">Child action</button>
            </FloatingTooltip>,
            owner.body,
        ),
    );
    const anchor = within(owner.body).getByRole('button');
    fireEvent.pointerMove(anchor, {pointerType: 'mouse'});
    expect(within(owner.body).getByRole('tooltip')).toHaveTextContent('Child help');
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.keyDown(owner, {key: 'Escape'});
    expect(within(owner.body).queryByRole('tooltip')).toBeNull();
    view.unmount();
    frame.remove();
});

describe('FloatingTooltip intent', () => {
    afterEach(() => vi.useRealTimers());

    it('does no content work for a large idle list and cancels pending/open help on scroll', () => {
        vi.useFakeTimers();
        const content = vi.fn(() => 'Details');
        const {container} = render(
            <div>
                {Array.from({length: 100}, (_, id) => (
                    <FloatingTooltip key={id} content={content}>
                        <button type="button">Item {id}</button>
                    </FloatingTooltip>
                ))}
            </div>,
        );
        expect(content).not.toHaveBeenCalled();
        expect(screen.queryAllByRole('tooltip', {hidden: true})).toHaveLength(0);
        const trigger = screen.getByRole('button', {name: 'Item 0'});
        fireEvent.pointerEnter(trigger, {pointerType: 'mouse'});
        advance();
        expect(content).not.toHaveBeenCalled();
        move(trigger);
        fireEvent.scroll(container);
        advance();
        expect(content).not.toHaveBeenCalled();
        move(trigger);
        advance();
        expect(screen.getAllByRole('tooltip')).toHaveLength(1);
        fireEvent.scroll(container);
        expect(screen.queryByRole('tooltip', {hidden: true})).toBeNull();
        advance();
        expect(screen.queryByRole('tooltip', {hidden: true})).toBeNull();
    });

    it('ignores touch movement, dismisses with Escape, and cancels on unmount', () => {
        vi.useFakeTimers();
        const content = vi.fn(() => 'Details');
        const {unmount} = render(
            <FloatingTooltip content={content}>
                <button>Action</button>
            </FloatingTooltip>,
        );
        const trigger = screen.getByRole('button');
        fireEvent.pointerMove(trigger, {pointerType: 'touch'});
        advance();
        expect(content).not.toHaveBeenCalled();
        move(trigger);
        advance();
        expect(screen.getByRole('tooltip')).toBeVisible();
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(screen.queryByRole('tooltip')).toBeNull();
        move(trigger);
        unmount();
        content.mockClear();
        advance();
        expect(content).not.toHaveBeenCalled();
    });
    it('delegates many anchors to one tooltip and cancels stale content across gaps', () => {
        vi.useFakeTimers();
        render(
            <FloatingTooltip
                anchorSelector="[data-hour]"
                content={(anchor) => anchor?.dataset.hour}
            >
                <span data-hour="one">First bar</span>
                <span data-hour="two">Second bar</span>
                <span>Gap</span>
            </FloatingTooltip>,
        );
        move(screen.getByText('First bar'));
        advance();
        expect(screen.getByRole('tooltip')).toHaveTextContent('one');
        move(screen.getByText('Second bar'));
        expect(screen.queryByRole('tooltip')).toBeNull();
        advance();
        expect(screen.getByRole('tooltip')).toHaveTextContent('two');
        move(screen.getByText('Gap'));
        advance();
        expect(screen.queryByRole('tooltip')).toBeNull();
        fireEvent.pointerMove(screen.getByText('First bar'), {pointerType: 'mouse', buttons: 1});
        advance();
        expect(screen.queryByRole('tooltip')).toBeNull();
    });
    it('lets an acknowledged native control own help and restores the web fallback', async () => {
        vi.useFakeTimers();
        const {rerender} = render(
            <FloatingTooltip content="Help">
                <button data-native-glass-active="true">Action</button>
            </FloatingTooltip>,
        );
        move(screen.getByRole('button'));
        advance();
        expect(screen.queryByRole('tooltip')).toBeNull();
        rerender(
            <FloatingTooltip content="Help">
                <button>Action</button>
            </FloatingTooltip>,
        );
        move(screen.getByRole('button'));
        advance();
        expect(screen.getByRole('tooltip')).toBeVisible();
        await act(async () => {
            screen.getByRole('button').setAttribute('data-native-glass-active', 'true');
        });
        expect(screen.queryByRole('tooltip')).toBeNull();
    });
});
