import {Dialog} from '@duckbugio/glass-ui';
import {beginOverlayPresentation} from '@duckbugio/glass-ui/internal';
import {useState} from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it, vi} from 'vitest';
import type {InputEvent} from '@duckbugio/glass-native';
import {useIosBackSwipe} from './useIosBackSwipe';

const native = vi.hoisted(() => ({
    listener: undefined as ((event: InputEvent) => void) | undefined,
}));
vi.mock('@tauri-apps/api/core', async (original) => ({
    ...(await original<Record<string, unknown>>()),
    isTauri: () => true,
}));
vi.mock('@duckbugio/glass-native', async (original) => ({
    ...(await original<Record<string, unknown>>()),
    onInput: async (listener: (event: InputEvent) => void) => {
        native.listener = listener;
        return () => {
            if (native.listener === listener) native.listener = undefined;
        };
    },
}));
const nativeSwipe = (
    phase: 'began' | 'changed' | 'ended' | 'cancelled',
    x: number,
    epoch = 'one',
) =>
    native.listener?.({
        type: 'edgeSwipe',
        surfaceId: 'leading',
        itemId: 'action',
        epoch,
        gestureId: epoch,
        phase,
        x,
        y: 100,
        time: phase === 'began' ? 0 : 300,
    });

const startSwipe = () => fireEvent.touchStart(document, {touches: [{clientX: 10, clientY: 100}]});
const endSwipe = () =>
    fireEvent.touchEnd(document, {changedTouches: [{clientX: 100, clientY: 110}]});

it('discards a cancelled touch sequence', () => {
    const onBack = vi.fn();
    render(<Example onBack={onBack} />);
    startSwipe();
    fireEvent.touchCancel(document);
    endSwipe();
    expect(onBack).not.toHaveBeenCalled();
});

it('locks vertical intent before an end coordinate can look like navigation', () => {
    const onBack = vi.fn();
    render(<Example onBack={onBack} />);
    startSwipe();
    fireEvent.touchMove(document, {touches: [{clientX: 12, clientY: 130}]});
    endSwipe();
    expect(onBack).not.toHaveBeenCalled();
});

it('leaves horizontal scroll owners in charge even when they start at the screen edge', () => {
    const onBack = vi.fn();
    render(<Example onBack={onBack} />);
    const strip = document.createElement('div');
    strip.style.overflowX = 'auto';
    Object.defineProperties(strip, {scrollWidth: {value: 600}, clientWidth: {value: 320}});
    document.body.append(strip);
    fireEvent.touchStart(strip, {touches: [{clientX: 10, clientY: 100}]});
    endSwipe();
    expect(onBack).not.toHaveBeenCalled();
    strip.remove();
});

function Interactive({
    progress,
    finish,
    resetKey,
    edgeOnly,
    menuOpen,
}: {
    progress: (distance: number) => void;
    finish: (complete: boolean) => void;
    resetKey?: string;
    edgeOnly?: boolean;
    menuOpen?: boolean;
}) {
    useIosBackSwipe(true, vi.fn(), {
        onProgress: progress,
        onFinish: finish,
        resetKey,
        edgeOnly,
        menuOpen,
    });
    return null;
}

it('opens the root menu from the content and abandons an interrupted drag', () => {
    const progress = vi.fn(),
        finish = vi.fn();
    render(<Interactive progress={progress} finish={finish} edgeOnly={false} />);
    fireEvent.touchStart(document, {touches: [{clientX: 150, clientY: 100}]});
    fireEvent.touchMove(document, {touches: [{clientX: 240, clientY: 100}]});
    fireEvent.touchEnd(document, {changedTouches: [{clientX: 240, clientY: 100}]});
    expect(progress).toHaveBeenLastCalledWith(90);
    expect(finish).toHaveBeenLastCalledWith(true);
    startSwipe();
    fireEvent.touchMove(document, {touches: [{clientX: 80, clientY: 100}]});
    fireEvent(window, new Event('pagehide'));
    endSwipe();
    expect(finish).toHaveBeenLastCalledWith(false);
});

it('tracks the finger continuously and cancels a reversed menu reveal', () => {
    const progress = vi.fn(),
        finish = vi.fn();
    render(<Interactive progress={progress} finish={finish} />);
    startSwipe();
    fireEvent.touchMove(document, {touches: [{clientX: 45, clientY: 100}]});
    fireEvent.touchMove(document, {touches: [{clientX: 80, clientY: 100}]});
    fireEvent.touchMove(document, {touches: [{clientX: 15, clientY: 100}]});
    fireEvent.touchEnd(document, {changedTouches: [{clientX: 15, clientY: 100}]});
    expect(progress.mock.calls).toEqual([[35], [70], [5]]);
    expect(finish).toHaveBeenCalledExactlyOnceWith(false);
});

it('restores an open menu after a cancelled closing swipe, but closes it on route reset', () => {
    const progress = vi.fn(),
        finish = vi.fn();
    const view = render(
        <Interactive
            progress={progress}
            finish={finish}
            edgeOnly={false}
            menuOpen
            resetKey="one"
        />,
    );
    fireEvent.touchStart(document, {touches: [{clientX: 200, clientY: 100}]});
    fireEvent.touchMove(document, {touches: [{clientX: 175, clientY: 100}]});
    fireEvent.touchCancel(document);
    expect(finish).toHaveBeenLastCalledWith(true);
    fireEvent.touchStart(document, {touches: [{clientX: 200, clientY: 100}]});
    fireEvent.touchMove(document, {touches: [{clientX: 175, clientY: 100}]});
    view.rerender(
        <Interactive
            progress={progress}
            finish={finish}
            edgeOnly={false}
            menuOpen
            resetKey="two"
        />,
    );
    expect(finish).toHaveBeenLastCalledWith(false);
});

it('cancels a pending reveal when the route changes before the finger releases', () => {
    const progress = vi.fn(),
        finish = vi.fn();
    const view = render(<Interactive progress={progress} finish={finish} resetKey="old" />);
    startSwipe();
    fireEvent.touchMove(document, {touches: [{clientX: 80, clientY: 100}]});
    view.rerender(<Interactive progress={progress} finish={finish} resetKey="new" />);
    endSwipe();
    expect(finish).toHaveBeenCalledExactlyOnceWith(false);
});

function Example({onBack, enabled = true}: {onBack: () => void; enabled?: boolean}) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState('');
    useIosBackSwipe(enabled, onBack, {resetKey: 'one'});
    return (
        <>
            <button onClick={() => setOpen(true)}>Create</button>
            <Dialog.Form open={open} title="Create application" onOpenChange={setOpen}>
                <input aria-label="Name" value={draft} onChange={(e) => setDraft(e.target.value)} />
            </Dialog.Form>
        </>
    );
}

it('preserves an open modal and its draft during a swipe, then restores navigation after close', async () => {
    const onBack = vi.fn();
    const user = userEvent.setup();
    render(<Example onBack={onBack} />);
    await user.click(screen.getByRole('button', {name: 'Create'}));
    await user.type(screen.getByRole('textbox', {name: 'Name'}), 'Keep this draft');
    startSwipe();
    endSwipe();
    expect(onBack).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', {name: 'Create application'})).toBeVisible();
    expect(screen.getByRole('textbox', {name: 'Name'})).toHaveValue('Keep this draft');
    await user.keyboard('{Escape}');
    startSwipe();
    endSwipe();
    expect(onBack).toHaveBeenCalledTimes(1);
});

it.each(['open', 'close'] as const)('ignores a gesture spanning modal %s', async (transition) => {
    const onBack = vi.fn();
    const user = userEvent.setup();
    render(<Example onBack={onBack} />);
    if (transition === 'close') await user.click(screen.getByRole('button', {name: 'Create'}));
    startSwipe();
    if (transition === 'close') await user.keyboard('{Escape}');
    else await user.click(screen.getByRole('button', {name: 'Create'}));
    endSwipe();
    expect(onBack).not.toHaveBeenCalled();
});

it('blocks a modal opened during a gesture and removes inactive listeners', async () => {
    const onBack = vi.fn();
    const view = render(<Example onBack={onBack} />);
    startSwipe();
    fireEvent.click(screen.getByRole('button', {name: 'Create'}));
    endSwipe();
    expect(onBack).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', {name: 'Close'}));
    view.rerender(<Example onBack={onBack} enabled={false} />);
    startSwipe();
    endSwipe();
    expect(onBack).not.toHaveBeenCalled();
    view.unmount();
    startSwipe();
    endSwipe();
    expect(onBack).not.toHaveBeenCalled();
});

it('cancels a gesture spanning a pending modal even if acquisition is cancelled before release', () => {
    const onBack = vi.fn();
    render(<Example onBack={onBack} />);
    startSwipe();
    let release: () => void = () => undefined;
    act(() => {
        release = beginOverlayPresentation();
    });
    act(() => release());
    endSwipe();
    expect(onBack).not.toHaveBeenCalled();
    startSwipe();
    endSwipe();
    expect(onBack).toHaveBeenCalledOnce();
});

it('uses the same interactive controller for a native leading control and ignores a stale route', () => {
    const progress = vi.fn(),
        finish = vi.fn();
    const view = render(<Interactive progress={progress} finish={finish} resetKey="one" />);
    nativeSwipe('began', 18);
    nativeSwipe('changed', 98);
    expect(progress).toHaveBeenLastCalledWith(80);
    view.rerender(<Interactive progress={progress} finish={finish} resetKey="two" />);
    nativeSwipe('ended', 180);
    expect(finish).toHaveBeenCalledExactlyOnceWith(false);
    nativeSwipe('began', 18, 'two');
    nativeSwipe('changed', 98, 'two');
    nativeSwipe('ended', 180, 'two');
    expect(finish).toHaveBeenLastCalledWith(true);
});

it('does not reveal navigation above a modal from a native edge sequence', async () => {
    const onBack = vi.fn();
    const user = userEvent.setup();
    render(<Example onBack={onBack} />);
    await user.click(screen.getByRole('button', {name: 'Create'}));
    nativeSwipe('began', 18);
    nativeSwipe('changed', 180);
    nativeSwipe('ended', 180);
    expect(onBack).not.toHaveBeenCalled();
});

it.each([0, 1, 2, 320])('yields the board leading edge only at scrollLeft %s', (scrollLeft) => {
    const onBack = vi.fn();
    render(<Example onBack={onBack} />);
    const strip = document.createElement('div');
    strip.setAttribute('data-yields-back-swipe', '');
    strip.style.overflowX = 'auto';
    Object.defineProperties(strip, {scrollWidth: {value: 900}, clientWidth: {value: 320}});
    strip.scrollLeft = scrollLeft;
    document.body.append(strip);
    fireEvent.touchStart(strip, {touches: [{clientX: 10, clientY: 100}]});
    fireEvent.touchMove(strip, {touches: [{clientX: 100, clientY: 100}]});
    endSwipe();
    expect(onBack).toHaveBeenCalledTimes(scrollLeft <= 1 ? 1 : 0);
    strip.remove();
});

const edge = (phase: 'began' | 'changed' | 'ended', x: number, time: number) =>
    native.listener?.({
        type: 'edgeSwipe',
        surfaceId: 'leading',
        itemId: 'action',
        epoch: 'velocity',
        gestureId: 'velocity',
        phase,
        x,
        y: 100,
        time,
    });

it('cancels a release whose latest motion reverses, even past the distance threshold', () => {
    const progress = vi.fn(),
        finish = vi.fn();
    render(<Interactive progress={progress} finish={finish} resetKey="velocity" />);
    edge('began', 18, 0);
    edge('changed', 250, 200);
    edge('changed', 200, 260);
    edge('ended', 160, 300);
    expect(finish).toHaveBeenCalledExactlyOnceWith(false);
});

it('commits a short flick from its release velocity rather than the gesture average', () => {
    const progress = vi.fn(),
        finish = vi.fn();
    render(<Interactive progress={progress} finish={finish} resetKey="velocity" />);
    edge('began', 18, 0);
    edge('changed', 30, 200);
    edge('changed', 45, 260);
    edge('ended', 70, 280);
    expect(finish).toHaveBeenCalledExactlyOnceWith(true);
});
