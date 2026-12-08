import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {mountNavigation, setNavigation} from '../guest-js/api.js';

const bridge = vi.hoisted(() => ({invoke: vi.fn()}));
vi.mock('@tauri-apps/api/core', () => ({isTauri: () => true, invoke: bridge.invoke}));
vi.mock('@tauri-apps/api/webview', () => ({
    getCurrentWebview: () => ({label: 'minimized', listen: async () => vi.fn()}),
}));
let controller: ReturnType<typeof mountNavigation> | undefined;
let frames: FrameRequestCallback[] = [];
const flushFrames = async () => {
    const callbacks = frames.splice(0);
    callbacks.forEach((callback) => callback(0));
    await new Promise((resolve) => setTimeout(resolve, 0));
};
const calls = () => bridge.invoke.mock.calls.filter(([name]) => name.endsWith('set_navigation'));

beforeEach(() => {
    frames = [];
    bridge.invoke.mockReset().mockResolvedValue({
        available: true,
        platform: 'ios',
        phone: true,
        bottomInset: 83,
    });
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
        frames.push(callback),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            disconnect() {}
        },
    );
});
afterEach(async () => {
    await controller?.dispose();
    controller = undefined;
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});

it('accepts omitted/boolean minimized state and rejects non-booleans before native dispatch', async () => {
    for (const minimized of [undefined, false, true])
        await setNavigation({items: [], minimized} as Parameters<typeof setNavigation>[0]);
    expect(calls()).toHaveLength(3);
    for (const minimized of [null, 'true', 1])
        await expect(
            setNavigation({items: [], minimized} as unknown as Parameters<typeof setNavigation>[0]),
        ).rejects.toThrow('Invalid native navigation minimized state');
    expect(calls()).toHaveLength(3);
});

// A search docked beside the tab bar reports the room it needs in CSS pixels.
it('passes a finite trailing inset to native and rejects invalid ones before dispatch', async () => {
    for (const trailingInset of [undefined, 0, 70.5])
        await setNavigation({items: [], trailingInset} as Parameters<typeof setNavigation>[0]);
    expect(calls()).toHaveLength(3);
    expect(calls().at(-1)?.[1]).toMatchObject({navigation: {trailingInset: 70.5}});
    for (const trailingInset of [-1, Number.NaN, '70'])
        await expect(
            setNavigation({items: [], trailingInset} as unknown as Parameters<
                typeof setNavigation
            >[0]),
        ).rejects.toThrow('Invalid native navigation trailing inset');
    expect(calls()).toHaveLength(3);
});

// Controls under a web sheet's dim stay native and dim with the page.
it('passes a boolean dimmed state to native and rejects other values before dispatch', async () => {
    for (const dimmed of [undefined, false, true])
        await setNavigation({items: [], dimmed} as Parameters<typeof setNavigation>[0]);
    expect(calls()).toHaveLength(3);
    expect(calls().at(-1)?.[1]).toMatchObject({navigation: {dimmed: true}});
    for (const dimmed of ['true', 1])
        await expect(
            setNavigation({items: [], dimmed} as unknown as Parameters<typeof setNavigation>[0]),
        ).rejects.toThrow('Invalid native navigation dimmed state');
    expect(calls()).toHaveLength(3);
});

it('coalesces scroll intent and preserves compact semantics and inset across modal recovery', async () => {
    const anchor = document.createElement('button');
    anchor.dataset.nativeGlassItem = 'home';
    anchor.getBoundingClientRect = () => new DOMRect(16, 776, 370, 64);
    document.body.append(anchor);
    const active = vi.fn(),
        layout = vi.fn();
    const options = {
        id: 'scroll-tabs',
        presentation: 'tabBar' as const,
        compact: true,
        minimized: false,
        items: [{id: 'home', title: 'Home', symbol: 'house'}],
        onAction: vi.fn(),
        onActiveChange: active,
        onLayout: layout,
    };
    controller = mountNavigation(anchor, options);
    await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith(true));
    for (let index = 0; index < 20; index++) controller.update({...options, minimized: true});
    await flushFrames();
    expect(calls()).toHaveLength(2);
    expect(calls().at(-1)?.[1].navigation).toMatchObject({minimized: true, compact: true});
    controller.update({...options, minimized: true, blocked: true});
    await flushFrames();
    expect(active).toHaveBeenLastCalledWith(false);
    controller.update({...options, minimized: true});
    await flushFrames();
    expect(active).toHaveBeenLastCalledWith(true);
    expect(calls().at(-1)?.[1].navigation).toMatchObject({minimized: true, visible: true});
    controller.update(options);
    await flushFrames();
    expect(calls().at(-1)?.[1].navigation.minimized).toBe(false);
    expect(layout.mock.calls.every(([value]) => value.bottomInset === 83)).toBe(true);
});
