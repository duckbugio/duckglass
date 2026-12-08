import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {mountNavigation, parseSrgb, setTint} from '../guest-js/api.js';

const bridge = vi.hoisted(() => ({invoke: vi.fn()}));
vi.mock('@tauri-apps/api/core', () => ({isTauri: () => true, invoke: bridge.invoke}));
vi.mock('@tauri-apps/api/webview', () => ({
    getCurrentWebview: () => ({label: 'tint', listen: async () => vi.fn()}),
}));

let controller: ReturnType<typeof mountNavigation> | undefined;
let frames: FrameRequestCallback[] = [];
const flushFrames = async () => {
    const callbacks = frames.splice(0);
    callbacks.forEach((callback) => callback(0));
    await new Promise((resolve) => setTimeout(resolve, 0));
};
const calls = (name: string) =>
    bridge.invoke.mock.calls.filter(([command]) => command === `plugin:native-glass|${name}`);

const tabButton = () => {
    const anchor = document.createElement('button');
    anchor.dataset.nativeGlassItem = 'home';
    anchor.getBoundingClientRect = () => new DOMRect(16, 776, 370, 64);
    return anchor;
};

beforeEach(() => {
    frames = [];
    bridge.invoke.mockReset().mockResolvedValue({available: true, platform: 'ios', phone: true});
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
    setTint(undefined);
    document.body.replaceChildren();
    document.documentElement.removeAttribute('style');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

it('reads hex, rgb() and the color(srgb …) form engines give a color-mix()', () => {
    expect(parseSrgb('#2f6fed')).toBe(0x2f6fed);
    expect(parseSrgb('#abc')).toBe(0xaabbcc);
    expect(parseSrgb('#2f6fedcc')).toBe(0x2f6fed);
    expect(parseSrgb('rgb(47, 111, 237)')).toBe(0x2f6fed);
    expect(parseSrgb('rgba(47, 111, 237, 0.5)')).toBe(0x2f6fed);
    expect(parseSrgb('rgb(47 111 237 / 50%)')).toBe(0x2f6fed);
    expect(parseSrgb('color(srgb 0.2 0.4 0.8)')).toBe(0x3366cc);
    expect(parseSrgb('color(srgb 20% 40% 80% / 0.4)')).toBe(0x3366cc);
    expect(parseSrgb('color(srgb 1.2 -0.1 0.5)')).toBe(0xff0080);
    for (const value of ['', 'blue', 'color(display-p3 1 0 0)', 'rgb(1, 2)', 'oklab(0.5 0 0)'])
        expect(parseSrgb(value)).toBeUndefined();
});

// Kit tokens are color-mix() expressions: the rail and tab selection must still get a colour.
it('resolves a color-mix() selection token to sRGB through a probe beside the anchor', async () => {
    const anchor = tabButton();
    const host = document.createElement('section');
    host.append(anchor);
    document.body.append(host);
    const computed = window.getComputedStyle.bind(window);
    const probes: Element[] = [];
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
        const style = computed(element, pseudo);
        if ((element as HTMLElement).style?.color === 'var(--dg-filter-rail-accent)') {
            probes.push(element);
            // The probe stands beside the anchor, so it inherits the anchor's scope.
            expect(element.parentElement).toBe(host);
            return {...style, color: 'color(srgb 0.2 0.4 0.8)'} as CSSStyleDeclaration;
        }
        if (element === anchor)
            // JSDOM does not cascade custom properties; a browser reports the declared mix.
            return new Proxy(style, {
                get: (target, key) =>
                    key === 'getPropertyValue'
                        ? (name: string) =>
                              name === '--dg-filter-rail-accent'
                                  ? 'color-mix(in sRGB, #2f6fed 80%, #000)'
                                  : target.getPropertyValue(name)
                        : Reflect.get(target, key),
            });
        return style;
    });
    controller = mountNavigation(anchor, {
        id: 'tabs',
        presentation: 'tabBar',
        selectedTintToken: '--dg-filter-rail-accent',
        items: [{id: 'home', title: 'Home', symbol: 'house'}],
        onAction: vi.fn(),
    });
    await vi.waitFor(async () => {
        await flushFrames();
        expect(calls('set_navigation').length).toBeGreaterThan(0);
    });
    expect(calls('set_navigation').at(-1)?.[1].navigation.selectedTint).toBe(0x3366cc);
    expect(probes.length).toBeGreaterThan(0);
    // The probe never stays in the document.
    expect(host.children).toHaveLength(1);
});

it('leaves the selection tint to native when the token is unset', async () => {
    const anchor = tabButton();
    document.body.append(anchor);
    controller = mountNavigation(anchor, {
        id: 'tabs',
        presentation: 'tabBar',
        selectedTintToken: '--dg-missing',
        items: [{id: 'home', title: 'Home', symbol: 'house'}],
        onAction: vi.fn(),
    });
    await vi.waitFor(async () => {
        await flushFrames();
        expect(calls('set_navigation').length).toBeGreaterThan(0);
    });
    expect(calls('set_navigation').at(-1)?.[1].navigation.selectedTint).toBeUndefined();
});

it('sends the app tint with its dark counterpart to every window once', () => {
    setTint('#2f6fed', '#6b9bff');
    setTint('#2f6fed', '#6b9bff');
    expect(calls('set_tint')).toEqual([
        ['plugin:native-glass|set_tint', {light: 0x2f6fed, dark: 0x6b9bff}],
    ]);
    setTint('not a colour');
    expect(calls('set_tint').at(-1)?.[1]).toEqual({light: null, dark: null});
});
