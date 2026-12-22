import {StrictMode, useRef} from 'react';
import {act, cleanup, render} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {setLiquidGlass} from '../appearance/index';
import {NativeGlassPassiveContext, NativeGlassScrollContext} from './NativeGlassScrollContent';
import {useNativeGlassSurface} from './useNativeGlassSurface';
import {AppStartupBoundary} from '../components/AppStartupBoundary/AppStartupBoundary';

const state = vi.hoisted(() => ({
    native: true,
    active: true,
    revision: 0,
    depth: 0,
    blocked: false,
    obscured: false,
    subscribers: new Set<() => void>(),
    subscribe: vi.fn(),
    navigation: vi.fn(),
    blocks: vi.fn(),
    obscures: vi.fn(),
    release: vi.fn(),
    activity: vi.fn(),
}));
vi.mock('../platform/isTauriShell', () => ({isTauriShell: () => state.native}));
vi.mock('@duckbugio/glass-native/react', () => ({
    useNativeNavigation: (...args: unknown[]) => {
        state.navigation(...args);
        return state.active;
    },
}));
vi.mock('../core/useOverlayLayer', () => ({
    getOverlayDepth: () => state.depth,
    getNativeOverlayPresentation: () => ({}),
    subscribeOverlayDepth: (callback: () => void) => {
        state.subscribe();
        state.subscribers.add(callback);
        return () => state.subscribers.delete(callback);
    },
    blocksNativeControl: () => {
        state.blocks();
        return state.blocked;
    },
    obscuresNativeControl: () => {
        state.obscures();
        return state.obscured;
    },
    dimsNativeControl: () => false,
    cancelNativeFocusHandoff: vi.fn(),
    releaseNativeOverlayActivity: state.release,
    setNativeOverlayActivity: state.activity,
}));
vi.mock('./nativeControlArtwork', () => ({readNativeControlArtwork: vi.fn()}));
const options = {
    id: 'eligibility',
    items: [{id: 'close', title: 'Close', symbol: 'xmark'}],
    onAction: vi.fn(),
};
function Probe({enabled = true}: {enabled?: boolean}) {
    const anchor = useRef<HTMLButtonElement>(null);
    useNativeGlassSurface(anchor, options, enabled);
    return <button ref={anchor}>Close</button>;
}
const notify = () =>
    act(() => {
        state.revision++;
        for (const callback of state.subscribers) callback();
    });

beforeEach(() => {
    vi.clearAllMocks();
    state.native = true;
    state.active = true;
    state.revision = 0;
    state.depth = 0;
    state.blocked = false;
    state.obscured = false;
    state.subscribers.clear();
    act(() => setLiquidGlass(true));
});
afterEach(cleanup);

describe('native surface eligibility subscription', () => {
    it.each(['web', 'disabled', 'glass-off', 'scrolling'])(
        'does not subscribe or read overlay geometry while %s',
        (mode) => {
            state.native = mode !== 'web';
            state.depth = 1;
            if (mode === 'glass-off') act(() => setLiquidGlass(false));
            render(
                <NativeGlassScrollContext.Provider value={mode === 'scrolling'}>
                    <Probe enabled={mode !== 'disabled'} />
                </NativeGlassScrollContext.Provider>,
            );
            const renders = state.navigation.mock.calls.length;
            notify();
            expect(state.subscribe).not.toHaveBeenCalled();
            expect(state.blocks).not.toHaveBeenCalled();
            expect(state.obscures).not.toHaveBeenCalled();
            expect(state.navigation).toHaveBeenCalledTimes(renders);
            expect(state.navigation.mock.lastCall?.[2]).toBe(false);
        },
    );

    it('shows a passive screen natively without taking input or overlay activity', () => {
        render(
            <NativeGlassPassiveContext value>
                <Probe />
            </NativeGlassPassiveContext>,
        );
        expect(state.navigation.mock.lastCall?.[1]).toMatchObject({
            blocked: false,
            interactive: false,
        });
        expect(state.navigation.mock.lastCall?.[2]).toBe(true);
    });

    it('reads the current overlay on enable and receives subsequent revisions', () => {
        const view = render(<Probe enabled={false} />);
        state.depth = 1;
        state.blocked = true;
        state.obscured = true;
        notify();
        view.rerender(<Probe />);
        expect(state.subscribers.size).toBe(1);
        expect(state.navigation.mock.lastCall?.[1]).toMatchObject({blocked: true});
        state.blocked = false;
        state.obscured = false;
        notify();
        expect(state.navigation.mock.lastCall?.[1]).toMatchObject({blocked: false});
        view.rerender(<Probe enabled={false} />);
        expect(state.subscribers.size).toBe(0);
        expect(state.release).toHaveBeenCalled();
    });

    it('renders only when what the layers do to the control changes', () => {
        state.depth = 1;
        state.blocked = true;
        render(<Probe />);
        const renders = state.navigation.mock.calls.length;
        for (let frame = 0; frame < 5; frame++) notify();
        expect(state.navigation).toHaveBeenCalledTimes(renders);
        state.blocked = false;
        notify();
        expect(state.navigation.mock.lastCall?.[1]).toMatchObject({interactive: true});
    });

    it('retains navigation backgrounds without a web mirror and still obscures ordinary dialogs', () => {
        state.depth = 1;
        state.blocked = true;
        const view = render(<Probe />);
        const anchor = view.getByRole('button');
        expect(state.navigation.mock.lastCall?.[1]).toMatchObject({
            blocked: false,
            interactive: false,
        });
        expect(anchor).not.toHaveAttribute('data-native-glass-obscured');
        state.obscured = true;
        notify();
        expect(state.navigation.mock.lastCall?.[1]).toMatchObject({
            blocked: true,
            interactive: false,
        });
        expect(anchor).toHaveAttribute('data-native-glass-obscured');
        state.depth = 0;
        notify();
        expect(state.navigation.mock.lastCall?.[1]).toMatchObject({
            blocked: false,
            interactive: true,
        });
        expect(anchor).not.toHaveAttribute('data-native-glass-obscured');
    });

    it('switches subscriptions with glass, scroll scope and shell eligibility', () => {
        const view = render(
            <NativeGlassScrollContext.Provider value={false}>
                <Probe />
            </NativeGlassScrollContext.Provider>,
        );
        expect(state.subscribers.size).toBe(1);
        act(() => setLiquidGlass(false));
        expect(state.subscribers.size).toBe(0);
        act(() => setLiquidGlass(true));
        expect(state.subscribers.size).toBe(1);
        view.rerender(
            <NativeGlassScrollContext.Provider value={true}>
                <Probe />
            </NativeGlassScrollContext.Provider>,
        );
        expect(state.subscribers.size).toBe(0);
        state.native = false;
        view.rerender(
            <NativeGlassScrollContext.Provider value={false}>
                <Probe />
            </NativeGlassScrollContext.Provider>,
        );
        expect(state.subscribers.size).toBe(0);
        state.native = true;
        view.rerender(
            <NativeGlassScrollContext.Provider value={false}>
                <Probe />
            </NativeGlassScrollContext.Provider>,
        );
        expect(state.subscribers.size).toBe(1);
    });

    it('leaves exactly one live subscription after StrictMode replay and none after unmount', () => {
        const view = render(
            <StrictMode>
                <Probe />
            </StrictMode>,
        );
        expect(state.subscribers.size).toBe(1);
        view.unmount();
        expect(state.subscribers.size).toBe(0);
        expect(state.release).toHaveBeenCalled();
    });

    it('keeps the controls of a page under the startup splash hidden until the reveal', async () => {
        const view = render(
            <AppStartupBoundary ready={false}>
                <Probe />
            </AppStartupBoundary>,
        );
        expect(state.navigation.mock.lastCall?.[1]).toMatchObject({blocked: true});
        view.rerender(
            <AppStartupBoundary ready>
                <Probe />
            </AppStartupBoundary>,
        );
        await vi.waitFor(() =>
            expect(state.navigation.mock.lastCall?.[1]).toMatchObject({blocked: false}),
        );
    });
});
