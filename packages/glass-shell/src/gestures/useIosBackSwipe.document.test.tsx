import {useRef} from 'react';
import {createPortal} from 'react-dom';
import {cleanup, fireEvent, render, within} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import {useOverlayLayer} from '@duckbugio/glass-ui/internal';
import {useIosBackSwipe} from './useIosBackSwipe';

afterEach(() => {
    cleanup();
    document.body.replaceChildren();
});

function ChildLayer({owner, onBack}: {owner: Document; onBack: () => void}) {
    const ref = useRef<HTMLDivElement>(null);
    useOverlayLayer({open: true, modal: true, ref, onClose: () => undefined});
    useIosBackSwipe(true, onBack, {owner: () => ref.current});
    return createPortal(
        <div ref={ref} role="dialog">
            <header>Header</header>
            <input aria-label="Draft" />
            <div data-testid="scroll" style={{overflowX: 'auto'}}>
                Scroll
            </div>
        </div>,
        owner.body,
    );
}

it('handles child-document touches, respects its input/scroll owners and cleans up its listeners', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const owner = frame.contentDocument;
    if (!owner) throw new Error('Missing child document');
    const onBack = vi.fn();
    const view = render(<ChildLayer owner={owner} onBack={onBack} />);
    const header = within(owner.body).getByText('Header');
    const start = (target: Element | Document) =>
        fireEvent.touchStart(target, {touches: [{clientX: 10, clientY: 100}]});
    const end = (target: Element | Document) =>
        fireEvent.touchEnd(target, {changedTouches: [{clientX: 180, clientY: 100}]});
    start(document);
    end(document);
    expect(onBack).not.toHaveBeenCalled();
    start(header);
    end(header);
    expect(onBack).toHaveBeenCalledOnce();
    onBack.mockClear();
    const input = within(owner.body).getByRole('textbox');
    start(input);
    end(input);
    const scroll = within(owner.body).getByTestId('scroll');
    Object.defineProperties(scroll, {scrollWidth: {value: 600}, clientWidth: {value: 320}});
    start(scroll);
    end(scroll);
    expect(onBack).not.toHaveBeenCalled();
    start(header);
    fireEvent.blur(owner.defaultView as Window);
    end(header);
    expect(onBack).not.toHaveBeenCalled();
    view.unmount();
    start(owner);
    end(owner);
    expect(onBack).not.toHaveBeenCalled();
});
