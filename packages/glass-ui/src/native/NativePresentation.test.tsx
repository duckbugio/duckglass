import {act, cleanup, fireEvent, render, waitFor} from '@testing-library/react';
import {createPortal} from 'react-dom';
import {type PropsWithChildren, useLayoutEffect, useRef} from 'react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {
    getOverlayDepth,
    hasPendingOverlay,
    isOverlayTriggerBlocked,
    obscuresNativeControl,
} from '../core/useOverlayLayer';
import {
    NativePresentation,
    useNativePresentationSurface,
    usePresentationDocument,
    useTopPresentationDocument,
} from './NativePresentation';

const sdk = vi.hoisted(() => ({
    getCapabilities: vi.fn(),
    acquirePresentation: vi.fn(),
    whenNativeIdle: vi.fn(),
}));
vi.mock('@tauri-apps/api/core', () => ({isTauri: () => true}));
vi.mock('@duckbugio/glass-native', () => sdk);
let iframe: HTMLIFrameElement;
const extraFrames: HTMLIFrameElement[] = [];
let target: Document;
let completeUpdate: () => void;
let lease: {
    id: string;
    document: Document;
    show: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
};

function Surface({title, children}: PropsWithChildren<{title: string}>) {
    const owner = usePresentationDocument();
    const ref = useRef<HTMLDivElement>(null);
    useNativePresentationSurface(ref);
    return createPortal(
        <div ref={ref} className="dg-modal__surface" style={{borderTopLeftRadius: 24}}>
            <h1>{title}</h1>
            <input aria-label="Draft" defaultValue="Initial draft" />
            {children}
        </div>,
        owner.body,
    );
}
const view = (open = true, title = 'Details') => (
    <NativePresentation open={open}>{open && <Surface title={title} />}</NativePresentation>
);
const nextLease = (id: string) => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    extraFrames.push(frame);
    const owner = frame.contentWindow as Window & typeof globalThis;
    owner.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
    return {
        id,
        document: owner.document,
        show: vi.fn().mockResolvedValue(undefined),
        update: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
    };
};
function TopDocument() {
    const current = useTopPresentationDocument();
    return (
        <output data-testid="top-document">
            {current === document ? 'main' : current.body.dataset.testOwner}
        </output>
    );
}

beforeEach(() => {
    iframe = document.createElement('iframe');
    document.body.append(iframe);
    const childDocument = iframe.contentDocument;
    if (!childDocument) throw new Error('Missing child document');
    target = childDocument;
    const owner = target.defaultView as Window & typeof globalThis;
    owner.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
    lease = {
        id: 'presentation-test',
        document: target,
        show: vi.fn().mockResolvedValue(undefined),
        update: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
    };
    lease.update.mockImplementationOnce(
        () =>
            new Promise<void>((resolve) => {
                completeUpdate = resolve;
            }),
    );
    sdk.getCapabilities.mockReset().mockResolvedValue({presentations: true});
    sdk.acquirePresentation.mockReset().mockResolvedValue(lease);
    sdk.whenNativeIdle.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
    cleanup();
    iframe.remove();
    for (const frame of extraFrames.splice(0)) frame.remove();
});

it('shows only after geometry is acknowledged and preserves the live portal and draft', async () => {
    const {rerender} = render(view());
    await waitFor(() => expect(lease.update).toHaveBeenCalled());
    expect(lease.show).not.toHaveBeenCalled();
    expect(target.body.hasAttribute('data-native-presentation')).toBe(true);
    expect(target.documentElement.hasAttribute('data-native-presentation')).toBe(true);
    const input = target.querySelector('input');
    if (!input) throw new Error('Missing draft input');
    fireEvent.change(input, {target: {value: 'Retained draft'}});
    await act(async () => completeUpdate());
    await waitFor(() => expect(lease.show).toHaveBeenCalledOnce());
    rerender(view(true, 'Updated title'));
    expect(target.querySelector('input')).toBe(input);
    expect(input.value).toBe('Retained draft');
    expect(sdk.acquirePresentation).toHaveBeenCalledOnce();
    rerender(view(false));
    await waitFor(() => expect(lease.close).toHaveBeenCalledOnce());
});

it('does not show a presentation closed while its first geometry update was pending', async () => {
    const {rerender} = render(view());
    await waitFor(() => expect(lease.update).toHaveBeenCalled());
    rerender(view(false));
    await waitFor(() => expect(lease.close).toHaveBeenCalledOnce());
    await act(async () => completeUpdate());
    expect(lease.show).not.toHaveBeenCalled();
});

it.each([false, true])(
    'waits for all observed geometry before show; cancelled=%s',
    async (cancelled) => {
        let finishSecond: () => void = () => undefined;
        let finishLatest: () => void = () => undefined;
        lease.update.mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    finishSecond = resolve;
                }),
        );
        lease.update.mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    finishLatest = resolve;
                }),
        );
        const {rerender} = render(view());
        await waitFor(() => expect(lease.update).toHaveBeenCalledOnce());
        const surface = target.querySelector<HTMLElement>('.dg-modal__surface');
        if (!surface) throw new Error('Missing presentation surface');
        let top = 40;
        surface.getBoundingClientRect = () => new DOMRect(20, top, 300, 420);
        target.documentElement.style.setProperty('--dg-visible-height', '460px');
        await waitFor(() => expect(lease.update).toHaveBeenCalledTimes(2));
        await act(async () => completeUpdate());
        await waitFor(() => expect(sdk.whenNativeIdle).toHaveBeenCalledExactlyOnceWith(target));
        top = 80;
        target.documentElement.style.setProperty('--dg-visible-height', '420px');
        await waitFor(() => expect(lease.update).toHaveBeenCalledTimes(3));
        await act(async () => finishSecond());
        expect(lease.show).not.toHaveBeenCalled();
        if (cancelled) rerender(view(false));
        await act(async () => finishLatest());
        expect(lease.show).toHaveBeenCalledTimes(cancelled ? 0 : 1);
    },
);

it.each(['offsetLeft', 'offsetTop', 'height'] as const)(
    'updates unchanged surface geometry when child viewport %s changes',
    async (property) => {
        const owner = target.defaultView as Window & typeof globalThis;
        const viewport = Object.assign(new owner.EventTarget(), {
            offsetLeft: 0,
            offsetTop: 0,
            height: 640,
        });
        Object.defineProperty(owner, 'visualViewport', {configurable: true, value: viewport});
        lease.update.mockReset().mockResolvedValue(undefined);
        const {unmount} = render(view());
        await waitFor(() => expect(lease.show).toHaveBeenCalledOnce());
        const geometry = lease.update.mock.lastCall?.[0];
        viewport[property] += 20;
        act(() => viewport.dispatchEvent(new owner.Event('scroll')));
        await waitFor(() => expect(lease.update).toHaveBeenCalledTimes(2));
        expect(lease.update.mock.lastCall?.[0]).toEqual(geometry);
        act(() => viewport.dispatchEvent(new owner.Event('scroll')));
        expect(lease.update).toHaveBeenCalledTimes(2);
        Object.defineProperty(owner, 'innerWidth', {
            configurable: true,
            value: owner.innerWidth + 20,
        });
        act(() => owner.dispatchEvent(new owner.Event('resize')));
        expect(lease.update).toHaveBeenCalledTimes(3);
        unmount();
        viewport[property] += 20;
        act(() => viewport.dispatchEvent(new owner.Event('scroll')));
        expect(lease.update).toHaveBeenCalledTimes(3);
    },
);

it.each([false, true])(
    'waits for native controls before showing; closed while waiting=%s',
    async (closed) => {
        let finishNative: () => void = () => undefined;
        sdk.whenNativeIdle.mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    finishNative = resolve;
                }),
        );
        const {rerender} = render(view());
        await waitFor(() => expect(lease.update).toHaveBeenCalled());
        await act(async () => completeUpdate());
        await waitFor(() => expect(sdk.whenNativeIdle).toHaveBeenCalledOnce());
        expect(lease.show).not.toHaveBeenCalled();
        if (closed) rerender(view(false));
        await act(async () => finishNative());
        expect(lease.show).toHaveBeenCalledTimes(closed ? 0 : 1);
    },
);

it('mounts its surface only after the target is ready and closes a cancelled acquisition', async () => {
    let ready: (value: typeof lease) => void = () => {
        throw new Error('No pending acquisition');
    };
    sdk.acquirePresentation.mockImplementationOnce(
        () =>
            new Promise<typeof lease>((resolve) => {
                ready = resolve;
            }),
    );
    const {rerender} = render(view());
    expect(hasPendingOverlay()).toBe(true);
    expect(getOverlayDepth()).toBe(0);
    expect(isOverlayTriggerBlocked(document.body)).toBe(true);
    expect(obscuresNativeControl(document.body, true)).toBe(false);
    await waitFor(() => expect(sdk.acquirePresentation).toHaveBeenCalledOnce());
    expect(target.querySelector('input')).toBeNull();
    expect(document.querySelector('input')).toBeNull();
    rerender(view(false));
    expect(hasPendingOverlay()).toBe(false);
    expect(isOverlayTriggerBlocked(document.body)).toBe(false);
    await act(async () => ready(lease));
    expect(lease.close).toHaveBeenCalledOnce();
    expect(lease.update).not.toHaveBeenCalled();
    expect(lease.show).not.toHaveBeenCalled();
});

it('keeps independent pending modal intents until each closes or falls back', async () => {
    let ready: (capabilities: {presentations: boolean}) => void = () => undefined;
    sdk.getCapabilities.mockReturnValue(
        new Promise((resolve) => {
            ready = resolve;
        }),
    );
    const first = render(view());
    const second = render(view());
    expect(hasPendingOverlay()).toBe(true);
    first.unmount();
    expect(hasPendingOverlay()).toBe(true);
    await act(async () => ready({presentations: false}));
    expect(hasPendingOverlay()).toBe(false);
    second.unmount();
    expect(hasPendingOverlay()).toBe(false);
});

it('retains navigation intent through child layout effects until modal effects can register', async () => {
    const layoutPending = vi.fn();
    function Probe() {
        useLayoutEffect(() => {
            layoutPending(hasPendingOverlay());
        }, []);
        return <Surface title="Ready" />;
    }
    render(
        <NativePresentation open>
            <Probe />
        </NativePresentation>,
    );
    await waitFor(() => expect(layoutPending).toHaveBeenCalledWith(true));
    expect(hasPendingOverlay()).toBe(false);
});

it.each(['dg-popup', 'dg-tooltip', 'dg-floating-tooltip__content', 'dg-toast'])(
    'updates native mask regions when a %s portal appears, changes size and disappears',
    async (kind) => {
        lease.update.mockReset().mockResolvedValue(undefined);
        render(view());
        await waitFor(() => expect(lease.show).toHaveBeenCalledOnce());
        const portal = target.createElement('div');
        portal.className = kind;
        portal.style.borderRadius = '12px';
        let width = 160;
        let y = 50;
        portal.getBoundingClientRect = () => new DOMRect(300, y, width, 80);
        target.body.append(portal);
        await waitFor(() =>
            expect(lease.update.mock.lastCall?.[0].regions).toEqual([
                {frame: {x: 300, y: 50, width: 160, height: 80}, radius: 12},
            ]),
        );
        width = 240;
        portal.textContent = 'A longer menu';
        await waitFor(() =>
            expect(lease.update.mock.lastCall?.[0].regions[0].frame.width).toBe(240),
        );
        y = 80;
        target.documentElement.style.setProperty('--dg-visible-height', '420px');
        await waitFor(() => expect(lease.update.mock.lastCall?.[0].regions[0].frame.y).toBe(80));
        y = 100;
        fireEvent.animationEnd(portal);
        await waitFor(() => expect(lease.update.mock.lastCall?.[0].regions[0].frame.y).toBe(100));
        portal.style.visibility = 'hidden';
        await waitFor(() => expect(lease.update.mock.lastCall?.[0].regions).toEqual([]));
        portal.style.visibility = 'visible';
        await waitFor(() => expect(lease.update.mock.lastCall?.[0].regions).toHaveLength(1));
        portal.remove();
        await waitFor(() => expect(lease.update.mock.lastCall?.[0].regions).toEqual([]));
    },
);

it('acquires a new document after closing and reopening without reusing the retired lease', async () => {
    lease.update.mockReset().mockResolvedValue(undefined);
    const next = nextLease('presentation-reopened');
    sdk.acquirePresentation.mockResolvedValueOnce(lease).mockResolvedValueOnce(next);
    const {rerender} = render(view());
    await waitFor(() => expect(lease.show).toHaveBeenCalledOnce());
    rerender(view(false));
    await waitFor(() => expect(lease.close).toHaveBeenCalledOnce());
    rerender(view());
    await waitFor(() => expect(next.show).toHaveBeenCalledOnce());
    expect(next.document.querySelector('input')).not.toBeNull();
    expect(target.querySelector('input')).toBeNull();
    expect(lease.close).toHaveBeenCalledOnce();
    expect(sdk.acquirePresentation).toHaveBeenCalledTimes(2);
});

it('closes a nested presentation without closing its parent and restores the top document', async () => {
    lease.update.mockReset().mockResolvedValue(undefined);
    const nested = nextLease('presentation-nested');
    target.body.dataset.testOwner = 'parent';
    nested.document.body.dataset.testOwner = 'nested';
    sdk.acquirePresentation.mockResolvedValueOnce(lease).mockResolvedValueOnce(nested);
    const tree = (open: boolean) => (
        <>
            <TopDocument />
            <NativePresentation open>
                <Surface title="Parent">
                    <NativePresentation open={open}>
                        {open && <Surface title="Nested" />}
                    </NativePresentation>
                </Surface>
            </NativePresentation>
        </>
    );
    const {rerender, getByTestId} = render(tree(true));
    await waitFor(() => expect(nested.show).toHaveBeenCalledOnce());
    expect(getByTestId('top-document').textContent).toBe('nested');
    const parentInput = target.querySelector('input');
    rerender(tree(false));
    await waitFor(() => expect(nested.close).toHaveBeenCalledOnce());
    expect(lease.close).not.toHaveBeenCalled();
    expect(target.querySelector('input')).toBe(parentInput);
    expect(getByTestId('top-document').textContent).toBe('parent');
});

it('replaces an unexpectedly closed native document and ignores a stale close notification', async () => {
    lease.update.mockReset().mockResolvedValue(undefined);
    const next = nextLease('presentation-recovered');
    sdk.acquirePresentation.mockResolvedValueOnce(lease).mockResolvedValueOnce(next);
    render(view());
    await waitFor(() => expect(lease.show).toHaveBeenCalledOnce());
    const closed = () =>
        window.dispatchEvent(
            new CustomEvent('native-glass:presentation-closed', {detail: {id: lease.id}}),
        );
    act(closed);
    await waitFor(() => expect(next.show).toHaveBeenCalledOnce());
    expect(lease.close).toHaveBeenCalledOnce();
    expect(target.querySelector('input')).toBeNull();
    expect(next.document.querySelector('input')).not.toBeNull();
    act(closed);
    expect(next.close).not.toHaveBeenCalled();
    expect(sdk.acquirePresentation).toHaveBeenCalledTimes(2);
});

it.each(['update', 'show'] as const)(
    'releases the hidden host when its initial %s fails',
    async (operation) => {
        lease.update.mockReset().mockResolvedValue(undefined);
        lease[operation].mockRejectedValueOnce(new Error('Native presentation failed'));
        render(view());
        await waitFor(() => expect(lease.close).toHaveBeenCalledOnce());
    },
);

it('sends the current scrim progress without dimming the native material itself', async () => {
    render(view());
    await waitFor(() => expect(lease.update).toHaveBeenCalled());
    await act(async () => completeUpdate());
    lease.update.mockResolvedValue(undefined);
    const surface = target.querySelector<HTMLElement>('.dg-modal__surface') as HTMLElement;
    act(() => {
        surface.style.setProperty('--dg-sheet-dim', '0.14');
        surface.style.setProperty('--dg-sheet-progress', '0.5');
    });
    await waitFor(() =>
        expect(lease.update).toHaveBeenLastCalledWith(
            expect.objectContaining({backdropOpacity: 0.07, material: true}),
        ),
    );
    act(() => surface.style.setProperty('--dg-sheet-progress', '0'));
    await waitFor(() =>
        expect(lease.update).toHaveBeenLastCalledWith(
            expect.objectContaining({backdropOpacity: 0, material: true}),
        ),
    );
    expect(sdk.acquirePresentation).toHaveBeenCalledOnce();
});

it('requests guarded native sheet dismissal without removing the live document', async () => {
    sdk.getCapabilities.mockResolvedValue({
        presentations: true,
        nativeSheets: true,
        platform: 'ios',
    });
    const onDismiss = vi.fn();
    const sheet = {mode: 'compact' as const, expandable: true, dismissible: true, controlled: true};
    render(
        <NativePresentation open sheet={sheet} onDismiss={onDismiss}>
            <Surface title="Draft" />
        </NativePresentation>,
    );
    await waitFor(() => expect(lease.update).toHaveBeenCalled());
    await act(async () => completeUpdate());
    await waitFor(() => expect(lease.show).toHaveBeenCalled());
    expect(sdk.acquirePresentation).toHaveBeenCalledWith({sheet});
    act(() =>
        window.dispatchEvent(
            new CustomEvent('native-glass:sheet-dismiss-requested', {detail: {id: lease.id}}),
        ),
    );
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(target.querySelector('input')).not.toBeNull();
    expect(lease.close).not.toHaveBeenCalled();
});

it('does not treat an unexpected native child termination as user dismissal', async () => {
    sdk.getCapabilities.mockResolvedValue({
        presentations: true,
        nativeSheets: true,
        platform: 'ios',
    });
    const onDismiss = vi.fn();
    const sheet = {
        mode: 'compact' as const,
        expandable: false,
        dismissible: true,
        controlled: false,
    };
    render(
        <NativePresentation open sheet={sheet} onDismiss={onDismiss}>
            <Surface title="Draft" />
        </NativePresentation>,
    );
    await waitFor(() => expect(lease.update).toHaveBeenCalled());
    act(() =>
        window.dispatchEvent(
            new CustomEvent('native-glass:presentation-closed', {detail: {id: lease.id}}),
        ),
    );
    expect(onDismiss).not.toHaveBeenCalled();
});

it('reacquires a native sheet reopened before its prior dismissal completes', async () => {
    sdk.getCapabilities.mockResolvedValue({
        presentations: true,
        nativeSheets: true,
        platform: 'ios',
    });
    let finishClose!: () => void;
    lease.close.mockImplementation(
        () =>
            new Promise<void>((resolve) => {
                finishClose = resolve;
            }),
    );
    const successor = nextLease('reopened');
    sdk.acquirePresentation.mockResolvedValueOnce(lease).mockResolvedValueOnce(successor);
    const sheet = {
        mode: 'compact' as const,
        expandable: false,
        dismissible: true,
        controlled: false,
    };
    const renderSheet = (open: boolean) => (
        <NativePresentation open={open} sheet={sheet}>
            <Surface title="Draft" />
        </NativePresentation>
    );
    const {rerender} = render(renderSheet(true));
    await waitFor(() => expect(lease.update).toHaveBeenCalled());
    await act(async () => completeUpdate());
    rerender(renderSheet(false));
    await waitFor(() => expect(lease.close).toHaveBeenCalled());
    rerender(renderSheet(true));
    await act(async () => finishClose());
    await waitFor(() => expect(sdk.acquirePresentation).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(successor.show).toHaveBeenCalled());
    expect(successor.close).not.toHaveBeenCalled();
});

it('does not open a swiped-away sheet again while its owner is still closing', async () => {
    sdk.getCapabilities.mockResolvedValue({
        presentations: true,
        nativeSheets: true,
        platform: 'ios',
    });
    const onDismiss = vi.fn();
    const sheet = {mode: 'large' as const, expandable: false, dismissible: true, controlled: false};
    const owner = (open: boolean) => (
        <NativePresentation open={open} sheet={sheet} onDismiss={onDismiss}>
            {open && <Surface title="Roadmap" />}
        </NativePresentation>
    );
    const {rerender} = render(owner(true));
    await waitFor(() => expect(lease.update).toHaveBeenCalled());
    await act(async () => completeUpdate());
    await waitFor(() => expect(lease.show).toHaveBeenCalled());
    act(() => {
        window.dispatchEvent(
            new CustomEvent('native-glass:presentation-closed', {
                detail: {id: lease.id, userDismissed: true},
            }),
        );
    });
    await act(async () => {
        await Promise.resolve();
    });
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(sdk.acquirePresentation).toHaveBeenCalledOnce();
    expect(hasPendingOverlay()).toBe(false);

    sdk.acquirePresentation.mockResolvedValue(nextLease('again'));
    rerender(owner(false));
    rerender(owner(true));
    await waitFor(() => expect(sdk.acquirePresentation).toHaveBeenCalledTimes(2));
});
