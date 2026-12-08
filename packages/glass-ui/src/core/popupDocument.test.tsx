import {act, cleanup, fireEvent, render, waitFor, within} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import {Popup} from './popup';

const scope = vi.hoisted(() => ({owner: undefined as Document | undefined}));
vi.mock('../native/NativePresentation', () => ({
    usePresentationDocument: () => scope.owner ?? document,
}));

afterEach(() => {
    cleanup();
    document.body.replaceChildren();
    scope.owner = undefined;
});

const childDocument = () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const owner = frame.contentDocument;
    if (!owner || !frame.contentWindow) throw new Error('Missing child document');
    Object.defineProperty(frame.contentWindow, 'innerWidth', {configurable: true, value: 320});
    Object.defineProperty(frame.contentWindow, 'innerHeight', {configurable: true, value: 480});
    return owner;
};

it('prefers the child anchor document, tracks its viewport and closes when its anchor detaches', async () => {
    const owner = childDocument();
    const anchor = owner.createElement('button');
    anchor.getBoundingClientRect = () => new DOMRect(300, 400, 20, 20);
    owner.body.append(anchor);
    const onClose = vi.fn();
    render(
        <Popup open anchorElement={anchor} onClose={onClose}>
            Popup content
        </Popup>,
    );
    const popup = within(owner.body).getByText('Popup content');
    Object.defineProperties(popup, {offsetWidth: {value: 180}, offsetHeight: {value: 120}});
    act(() => fireEvent.resize(owner.defaultView ?? window));
    expect(document.querySelector('.dg-popup')).toBeNull();
    expect(popup.style.left).toBe('132px');
    expect(popup.style.top).toBe('272px');
    fireEvent.pointerDown(anchor);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(owner.body);
    expect(onClose).toHaveBeenCalledWith(false);
    onClose.mockClear();
    act(() => anchor.remove());
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(popup.style.visibility).toBe('hidden');
});

it('uses the presentation document for a coordinate-only anchor and outside pointer input', () => {
    const owner = childDocument();
    scope.owner = owner;
    const anchor = {getBoundingClientRect: () => new DOMRect(20, 30, 0, 0)};
    const onClose = vi.fn();
    render(
        <Popup open anchorElement={anchor} onClose={onClose}>
            Coordinate popup
        </Popup>,
    );
    const popup = within(owner.body).getByText('Coordinate popup');
    expect(popup.style.left).toBe('20px');
    fireEvent.pointerDown(popup);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(owner.body);
    expect(onClose).toHaveBeenCalledExactlyOnceWith(false);
});
