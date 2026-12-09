import {act, cleanup, render, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import type * as NativeGlass from '@duckbugio/glass-native';
import {setLiquidGlass} from '../appearance/index';
import {DropdownMenu} from './DropdownMenu';

const bridge = vi.hoisted(() => ({invoke: vi.fn(), listen: vi.fn()}));
const source = vi.hoisted(() => ({delay: false, resume: () => {}}));
vi.mock('@tauri-apps/api/core', () => ({isTauri: () => true, invoke: bridge.invoke}));
vi.mock('@tauri-apps/api/webview', () => ({getCurrentWebview: () => ({listen: bridge.listen})}));
vi.mock('../platform/isTauriShell', () => ({isTauriShell: () => true}));
vi.mock('../native/nativeControlArtwork', () => ({readNativeControlArtwork: () => undefined}));
// Keep actual mountNavigation and React SDK lifecycle. Delay ONLY the public caller
// promise consumed by useNativeGlassSupport, not mountNavigation's internal capability call.
vi.mock('@duckbugio/glass-native', async (original) => {
    const actual = await original<typeof NativeGlass>();
    return {
        ...actual,
        getCapabilities: async () => {
            const capabilities = await actual.getCapabilities();
            if (source.delay)
                await new Promise<void>((resolve) => {
                    source.resume = resolve;
                });
            return capabilities;
        },
    };
});
const capabilities = {
    available: true,
    liquidGlass: true,
    engine: 'liquid-glass',
    platform: 'ios',
    phone: true,
};
const firstVisible = () =>
    bridge.invoke.mock.calls.find(
        ([command, args]) =>
            command === 'plugin:native-glass|set_navigation' && args?.navigation?.visible === true,
    );
const Fixture = ({disabled = true, label = 'Restricted actions'}) => (
    <DropdownMenu
        switcher={<button disabled={disabled}>{label}</button>}
        items={[{text: 'Copy'}]}
    />
);
beforeEach(() => {
    source.delay = false;
    source.resume = () => {};
    bridge.invoke.mockReset().mockResolvedValue(capabilities);
    bridge.listen.mockReset().mockResolvedValue(vi.fn());
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
        () => new DOMRect(20, 30, 200, 40),
    );
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            disconnect() {}
        },
    );
    act(() => setLiquidGlass(true));
});
afterEach(async () => {
    await act(async () => source.resume());
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it.each(['immediate', 'delayed-source'])(
    'sends the actual disabled descriptor in the FIRST visible native payload (%s)',
    async (mode) => {
        source.delay = mode === 'delayed-source';
        render(<Fixture />);
        try {
            await waitFor(() => expect(firstVisible()).toBeDefined());
            // Never search for a later correct update: the first visible IPC is the contract.
            expect(firstVisible()?.[1]).toMatchObject({
                navigation: {
                    items: [expect.objectContaining({title: 'Restricted actions', disabled: true})],
                },
            });
        } finally {
            await act(async () => source.resume());
        }
    },
);

it('keeps the first visible descriptor current when already-resolved support is re-enabled', async () => {
    const view = render(<Fixture disabled={false} label="Initial actions" />);
    await waitFor(() => expect(firstVisible()).toBeDefined());
    await act(async () => {
        await new Promise(requestAnimationFrame);
    });
    act(() => setLiquidGlass(false));
    await waitFor(() =>
        expect(
            bridge.invoke.mock.calls.some(
                ([command]) => command === 'plugin:native-glass|remove_navigation',
            ),
        ).toBe(true),
    );
    await act(async () => {
        await new Promise(requestAnimationFrame);
    });
    view.rerender(<Fixture />);
    bridge.invoke.mockClear();
    act(() => setLiquidGlass(true));
    await waitFor(() => expect(firstVisible()).toBeDefined());
    expect(firstVisible()?.[1]).toMatchObject({
        navigation: {
            items: [expect.objectContaining({title: 'Restricted actions', disabled: true})],
        },
    });
});
