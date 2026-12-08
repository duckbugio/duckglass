import {useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {act, cleanup, fireEvent, render, within} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {hasModalOverlay, useOverlayLayer} from './useOverlayLayer';
import {activeElementOf, focusFirst} from './overlayFocus';
import {useDialogSheet} from './useDialogSheet';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    document.body.replaceChildren();
});

const childDocument = () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const owner = frame.contentDocument;
    if (!owner) throw new Error('Missing child document');
    return {frame, owner};
};
const Layer = ({
    owner,
    name,
    onClose = () => undefined,
}: {
    owner: Document;
    name: string;
    onClose?: () => void;
}) => {
    const ref = useRef<HTMLDivElement>(null);
    const capture = useOverlayLayer({open: true, modal: true, ref, onClose});
    return createPortal(
        <div ref={ref} role="dialog" aria-label={name} onFocusCapture={capture}>
            <button>{name} first</button>
            <button>{name} last</button>
        </div>,
        owner.body,
    );
};

it('traps child-document Tab and Escape and restores the main-document opener', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const {owner, frame} = childDocument();
    const onClose = vi.fn();
    const view = render(<Layer owner={owner} name="Child" onClose={onClose} />);
    // The shell's Back gesture reads this to stay blocked under a modal layer.
    expect(hasModalOverlay()).toBe(true);
    act(() => vi.advanceTimersByTime(32));
    const first = within(owner.body).getByText('Child first');
    const last = within(owner.body).getByText('Child last');
    expect(activeElementOf()).toBe(first);
    expect(opener.inert).toBe(true);
    expect(frame.inert).not.toBe(true);
    expect(owner.body.style.overflow).toBe('hidden');
    last.focus();
    fireEvent.keyDown(last, {key: 'Tab'});
    expect(owner.activeElement).toBe(first);
    fireEvent.keyDown(first, {key: 'Escape'});
    expect(onClose).toHaveBeenCalledOnce();
    view.unmount();
    expect(hasModalOverlay()).toBe(false);
    expect(document.activeElement).toBe(opener);
    expect(opener.inert).not.toBe(true);
    expect(owner.body.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');
});

it('keeps only the nested document interactive and restores focus to the lower child layer', () => {
    const lower = childDocument();
    const upper = childDocument();
    const first = render(<Layer owner={lower.owner} name="Lower" />);
    act(() => vi.advanceTimersByTime(32));
    const opener = within(lower.owner.body).getByText('Lower last');
    opener.focus();
    const second = render(<Layer owner={upper.owner} name="Upper" />);
    act(() => vi.advanceTimersByTime(32));
    expect(lower.frame.inert).toBe(true);
    expect(upper.frame.inert).not.toBe(true);
    expect(within(lower.owner.body).getByRole('dialog', {hidden: true}).inert).toBe(true);
    expect(activeElementOf()).toBe(within(upper.owner.body).getByText('Upper first'));
    second.unmount();
    expect(lower.frame.inert).not.toBe(true);
    expect(activeElementOf()).toBe(opener);
    expect(lower.owner.body.style.overflow).toBe('hidden');
    expect(upper.owner.body.style.overflow).toBe('');
    first.unmount();
});

it('skips controls inside closed child-document details when choosing initial focus', () => {
    const {owner} = childDocument();
    owner.body.innerHTML =
        '<div><details><summary>Details</summary><input autofocus /></details><button>Continue</button></div>';
    const root = owner.body.firstElementChild as HTMLElement;
    focusFirst(root);
    expect(owner.activeElement).toBe(root.querySelector('summary'));
});

it('captures a nested opener from the owning window when the portal has no frame element', () => {
    const lower = childDocument();
    const upper = childDocument();
    // A native child WKWebView is a same-origin window with no embedding DOM element.
    for (const entry of [lower, upper])
        Object.defineProperty(entry.frame.contentWindow, 'frameElement', {
            configurable: true,
            value: null,
        });
    const first = render(<Layer owner={lower.owner} name="Lower window" />);
    act(() => vi.advanceTimersByTime(32));
    const opener = within(lower.owner.body).getByText('Lower window last');
    opener.focus();
    const second = render(<Layer owner={upper.owner} name="Upper window" />);
    act(() => vi.advanceTimersByTime(32));
    expect(activeElementOf(upper.owner)).toBe(
        within(upper.owner.body).getByText('Upper window first'),
    );
    second.unmount();
    expect(activeElementOf(lower.owner)).toBe(opener);
    first.unmount();
});

it('uses the child viewport for sheet travel and leaves a scrolled child region in control', () => {
    const {owner, frame} = childDocument();
    Object.defineProperty(frame.contentWindow, 'innerHeight', {configurable: true, value: 420});
    const Sheet = () => {
        const dialogRef = useRef<HTMLDivElement>(null);
        useDialogSheet({
            open: true,
            enabled: true,
            elasticEntrance: false,
            dismissible: true,
            onDismiss: () => undefined,
            dialogRef,
        });
        return createPortal(
            <div>
                <div data-testid="surface">
                    <div ref={dialogRef}>
                        <div data-testid="scroll" style={{overflowY: 'auto'}}>
                            Content
                        </div>
                    </div>
                </div>
            </div>,
            owner.body,
        );
    };
    render(<Sheet />);
    const surface = within(owner.body).getByTestId('surface');
    expect(surface.style.transform).toBe('translateY(420px)');
    act(() => vi.advanceTimersByTime(1500));
    const scroll = within(owner.body).getByTestId('scroll');
    Object.defineProperties(scroll, {scrollHeight: {value: 1000}, clientHeight: {value: 100}});
    scroll.scrollTop = 60;
    fireEvent.touchStart(scroll, {touches: [{clientX: 100, clientY: 100}]});
    fireEvent.touchMove(scroll, {touches: [{clientX: 100, clientY: 130}]});
    fireEvent.touchMove(scroll, {touches: [{clientX: 100, clientY: 230}]});
    expect(surface.style.transform).toBe('');
});

it.each(['touchend', 'touchcancel'])(
    'follows a child-document header touch drag and handles %s',
    (release) => {
        const {owner, frame} = childDocument();
        Object.defineProperty(frame.contentWindow, 'innerHeight', {value: 420});
        const dismissed = vi.fn();
        const Sheet = () => {
            const dialogRef = useRef<HTMLDivElement>(null);
            const [open, setOpen] = useState(true);
            const mounted = useDialogSheet({
                open,
                enabled: true,
                elasticEntrance: false,
                dismissible: true,
                onDismiss: () => {
                    dismissed();
                    setOpen(false);
                },
                dialogRef,
            });
            return mounted
                ? createPortal(
                      <div>
                          <div data-testid="touch-surface">
                              <div ref={dialogRef}>
                                  <header>Drag header</header>
                              </div>
                          </div>
                      </div>,
                      owner.body,
                  )
                : null;
        };
        render(<Sheet />);
        act(() => vi.advanceTimersByTime(1500));
        const header = within(owner.body).getByText('Drag header');
        const surface = within(owner.body).getByTestId('touch-surface');
        const view = owner.defaultView as Window & typeof globalThis;
        const touch = (type: string, y: number) => {
            const event = new view.TouchEvent(type, {bubbles: true, cancelable: true});
            Object.defineProperty(event, 'touches', {value: [{clientX: 100, clientY: y}]});
            act(() => header.dispatchEvent(event));
            return event;
        };
        touch('touchstart', 100);
        touch('touchmove', 120);
        const move = touch('touchmove', 440);
        expect(move.defaultPrevented).toBe(true);
        expect(surface.style.transform).toBe('translateY(340px)');
        touch(release, 440);
        act(() => vi.advanceTimersByTime(1500));
        expect(dismissed).toHaveBeenCalledTimes(release === 'touchend' ? 1 : 0);
        if (release === 'touchend') {
            act(() => vi.advanceTimersByTime(1500));
            expect(owner.querySelector('header')).toBeNull();
        } else expect(surface.style.transform).toBe('');
    },
);
