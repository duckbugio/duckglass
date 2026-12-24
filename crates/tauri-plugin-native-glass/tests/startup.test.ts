// Tests use the host workspace Vitest runner; it is not a runtime package dependency.
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {
    getCapabilities,
    mountNavigation,
    onAction,
    setTint,
    syncNavigationPresentation,
    whenNativeIdle,
} from '../guest-js/api.js';

const bridge = vi.hoisted(() => ({invoke: vi.fn(), listen: vi.fn(), label: 'main'}));
vi.mock('@tauri-apps/api/core', () => ({isTauri: () => true, invoke: bridge.invoke}));
vi.mock('@tauri-apps/api/webview', () => ({
    getCurrentWebview: () => ({label: bridge.label, listen: bridge.listen}),
}));
const capabilities = {available: true, platform: 'ios', phone: true, liquidGlass: true};
const controllers: Array<ReturnType<typeof mountNavigation>> = [];
const pending: Array<() => void> = [];
const listeners: Array<{
    name: string;
    callback: (event: {payload: unknown}) => void;
    remove: ReturnType<typeof vi.fn>;
}> = [];
let frames: Array<FrameRequestCallback> = [];
const options = (id: string) => ({
    id,
    items: [{id: 'button', title: 'Button', symbol: 'gear'}],
    onAction: vi.fn(),
});
const anchor = (hidden = false) => {
    const parent = document.createElement('div');
    parent.hidden = hidden;
    const node = document.createElement('button');
    node.dataset.nativeGlassItem = 'button';
    node.getBoundingClientRect = () => new DOMRect(10, 20, 40, 40);
    parent.append(node);
    document.body.append(parent);
    return node;
};
const register = (name: string, callback: (event: {payload: unknown}) => void) => {
    const entry = {name, callback, remove: vi.fn()};
    listeners.push(entry);
    return entry.remove;
};
const mounted = (node: HTMLElement, config: Parameters<typeof mountNavigation>[1]) => {
    const controller = mountNavigation(node, config);
    controllers.push(controller);
    return controller;
};
const setCalls = () => bridge.invoke.mock.calls.filter(([name]) => name.endsWith('set_navigation'));
const drainFrames = () => {
    const current = frames;
    frames = [];
    for (const callback of current) callback(0);
};
beforeEach(() => {
    bridge.label = 'main';
    listeners.length = 0;
    frames = [];
    bridge.invoke.mockReset().mockResolvedValue(capabilities);
    bridge.listen
        .mockReset()
        .mockImplementation(async (name, callback) => register(name, callback));
    vi.stubGlobal(
        'requestAnimationFrame',
        vi.fn((callback) => {
            frames.push(callback);
            return frames.length;
        }),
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
    for (const resolve of pending.splice(0)) resolve();
    for (const controller of controllers.splice(0)) await controller.dispose();
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});
it('deduplicates only in-flight capabilities and refreshes later accessibility state', async () => {
    let resolve: (value: object) => void = () => {
        throw new Error('Capabilities request has not started');
    };
    bridge.invoke.mockReturnValueOnce(
        new Promise((done) => {
            resolve = done;
        }),
    );
    const first = getCapabilities(),
        second = getCapabilities();
    expect(bridge.invoke).toHaveBeenCalledTimes(1);
    resolve(capabilities);
    await Promise.all([first, second]);
    bridge.invoke.mockResolvedValue({...capabilities, reduceTransparency: true});
    expect(await getCapabilities()).toMatchObject({reduceTransparency: true});
    expect(bridge.invoke).toHaveBeenCalledTimes(2);
});
it('retries capabilities after a shared request fails', async () => {
    bridge.invoke.mockRejectedValueOnce(new Error('Detached webview'));
    const results = await Promise.allSettled([getCapabilities(), getCapabilities()]);
    expect(results.every((result) => result.status === 'rejected')).toBe(true);
    expect(bridge.invoke).toHaveBeenCalledTimes(1);
    expect(await getCapabilities()).toMatchObject({available: true});
    expect(bridge.invoke).toHaveBeenCalledTimes(2);
});
it.each(['unavailable', 'capabilities failure', 'listener failure'])(
    'keeps unavailable navigation idle after inert and updates: %s',
    async (reason) => {
        if (reason === 'unavailable')
            bridge.invoke.mockResolvedValue({...capabilities, available: false});
        if (reason === 'capabilities failure')
            bridge.invoke.mockRejectedValueOnce(new Error('Detached webview'));
        if (reason === 'listener failure')
            bridge.listen.mockRejectedValueOnce(new Error('Detached listener'));
        const node = anchor();
        const config = {...options('unavailable'), presentation: 'tabBar' as const};
        const controller = mounted(node, config);
        await whenNativeIdle();
        if (!node.parentElement) throw new Error('Anchor parent was removed');
        node.parentElement.setAttribute('inert', '');
        await Promise.resolve();
        drainFrames();
        const idle = vi.fn();
        const waiting = whenNativeIdle().then(idle);
        await vi.waitFor(() => expect(idle).toHaveBeenCalledOnce());
        await waiting;
        controller.update({...config, interactive: false});
        drainFrames();
        await expect(whenNativeIdle()).resolves.toBeUndefined();
        expect(setCalls()).toHaveLength(0);
    },
);
it('shares four parallel listeners and initializes without waiting for a frame', async () => {
    bridge.listen.mockImplementation(
        (name, callback) =>
            new Promise((resolve) => pending.push(() => resolve(register(name, callback)))),
    );
    const one = options('one'),
        two = options('two');
    const activeOne = vi.fn(),
        activeTwo = vi.fn();
    const first = mounted(anchor(), {...one, onActiveChange: activeOne});
    const second = mounted(anchor(), {...two, onActiveChange: activeTwo});
    await vi.waitFor(() => expect(bridge.listen).toHaveBeenCalledTimes(4));
    expect(setCalls()).toHaveLength(0);
    for (const resolve of pending.splice(0)) resolve();
    await vi.waitFor(() => expect(activeTwo).toHaveBeenLastCalledWith(true));
    expect(activeOne).toHaveBeenLastCalledWith(true);
    const action = listeners.find((entry) => entry.name.endsWith('action'));
    if (!action) throw new Error('Action listener was not registered');
    action.callback({payload: {surfaceId: 'one', itemId: 'button'}});
    expect(one.onAction).toHaveBeenCalledTimes(1);
    expect(two.onAction).not.toHaveBeenCalled();
    await first.dispose();
    expect(listeners.every((entry) => entry.remove.mock.calls.length === 0)).toBe(true);
    action.callback({payload: {surfaceId: 'two', itemId: 'button'}});
    expect(two.onAction).toHaveBeenCalledTimes(1);
    await second.dispose();
    expect(listeners.every((entry) => entry.remove.mock.calls.length === 1)).toBe(true);
    action.callback({payload: {surfaceId: 'two', itemId: 'button'}});
    expect(two.onAction).toHaveBeenCalledTimes(1);
});
it('republishes mounted surfaces with the app tint and clears an invalid one', async () => {
    const onActiveChange = vi.fn();
    mounted(anchor(), {...options('tinted'), onActiveChange});
    await vi.waitFor(() => expect(onActiveChange).toHaveBeenLastCalledWith(true));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    expect(setCalls()[0][1].navigation.tint).toBeUndefined();
    setTint('#2f6fed');
    drainFrames();
    await vi.waitFor(() => expect(setCalls()).toHaveLength(2));
    expect(setCalls()[1][1].navigation.tint).toBe(0x2f6fed);
    setTint('#2f6fed');
    drainFrames();
    await whenNativeIdle();
    expect(setCalls()).toHaveLength(2);
    setTint('blue');
    drainFrames();
    await vi.waitFor(() => expect(setCalls()).toHaveLength(3));
    expect(setCalls()[2][1].navigation.tint).toBeUndefined();
});
it('keeps hubs scoped to their webview', async () => {
    mounted(anchor(), options('same'));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    bridge.label = 'other';
    mounted(anchor(), options('other'));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(2));
    expect(bridge.listen).toHaveBeenCalledTimes(8);
});
it('hands a visible header slot to its next route without removing it or accepting stale input', async () => {
    const firstActive = vi.fn();
    const first = mounted(anchor(), {...options('header-search'), onActiveChange: firstActive});
    await vi.waitFor(() => expect(firstActive).toHaveBeenLastCalledWith(true));
    let apply: (value: object) => void = () => {
        throw new Error('Missing pending apply');
    };
    bridge.invoke.mockImplementation(
        async (name: string, args?: {navigation?: {interactive?: boolean}}) => {
            if (name.endsWith('set_navigation') && args?.navigation?.interactive !== false)
                return new Promise((resolve) => {
                    apply = resolve;
                    pending.push(() => resolve({}));
                });
            return capabilities;
        },
    );
    const previousGeneration = setCalls()[0][1].navigation.generation;
    const disposal = first.dispose();
    const successor = {...options('header-search'), onActiveChange: vi.fn()};
    mounted(anchor(), successor);
    expect(successor.onActiveChange).toHaveBeenLastCalledWith(true);
    await vi.waitFor(() => expect(setCalls()).toHaveLength(3));
    const action = listeners.findLast((entry) => entry.name.endsWith('action'));
    if (!action) throw new Error('Missing action listener');
    action.callback({payload: {surfaceId: 'header-search', itemId: 'button'}});
    expect(successor.onAction).not.toHaveBeenCalled();
    expect(
        bridge.invoke.mock.calls.filter(([name]) => name.endsWith('remove_navigation')),
    ).toHaveLength(0);
    const generation = setCalls()[1][1].navigation.generation;
    expect(generation).toBeGreaterThan(previousGeneration);
    expect(setCalls()[1][1].navigation).toMatchObject({interactive: false});
    apply({bottomInset: 0});
    await disposal;
    await vi.waitFor(() => {
        action.callback({
            payload: {surfaceId: 'header-search', itemId: 'button', generation: previousGeneration},
        });
        expect(successor.onAction).not.toHaveBeenCalled();
        action.callback({payload: {surfaceId: 'header-search', itemId: 'button', generation}});
        expect(successor.onAction).toHaveBeenCalledTimes(1);
    });
});
it('hides the web tab bar during native creation and hands it over before acknowledgement', async () => {
    let finishFirstUpdate: () => void = () => {
        throw new Error('Missing pending tab bar update');
    };
    bridge.invoke.mockImplementation(async (name: string) => {
        if (name.endsWith('set_navigation') && setCalls().length === 1) {
            return new Promise((resolve) => {
                finishFirstUpdate = () => resolve({bottomInset: 12});
                pending.push(finishFirstUpdate);
            });
        }
        return capabilities;
    });
    const config = {...options('tab-handoff'), presentation: 'tabBar' as const};
    const previousAnchor = anchor();
    const previousActive = vi.fn();
    const previous = mounted(previousAnchor, {...config, onActiveChange: previousActive});
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    expect(previousAnchor.dataset.nativeTabPaint).toBeDefined();
    expect(previousActive).not.toHaveBeenCalledWith(true);

    const disposal = previous.dispose();
    const nextAnchor = anchor();
    const nextActive = vi.fn();
    const next = mounted(nextAnchor, {...config, onActiveChange: nextActive});
    expect(nextAnchor.dataset.nativeTabPaint).toBeDefined();
    expect(nextActive).not.toHaveBeenCalledWith(true);

    finishFirstUpdate();
    await disposal;
    await vi.waitFor(() => expect(nextActive).toHaveBeenLastCalledWith(true));
    expect(bridge.invoke.mock.calls.some(([name]) => name.endsWith('remove_navigation'))).toBe(
        false,
    );
    expect(previousAnchor.dataset.nativeTabPaint).toBeUndefined();
    expect(nextAnchor.dataset.nativeTabPaint).toBeDefined();

    next.update({...config, blocked: true, onActiveChange: nextActive});
    drainFrames();
    await vi.waitFor(() => expect(nextActive).toHaveBeenLastCalledWith(false));
    expect(nextAnchor.dataset.nativeTabPaint).toBeUndefined();
});
it('inherits the measured tab layout before the successor can measure its fallback dock', async () => {
    bridge.invoke.mockImplementation(async (name: string) =>
        name.endsWith('set_navigation') ? {bottomInset: 84} : capabilities,
    );
    const config = {...options('measured-tab-handoff'), presentation: 'tabBar' as const};
    const layout = vi.fn();
    const previous = mounted(anchor(), {...config, onLayout: layout});
    await vi.waitFor(() => expect(layout).toHaveBeenCalledWith({bottomInset: 84}));
    const generation = setCalls()[0][1].navigation.generation;
    const listener = listeners.findLast((entry) => entry.name.endsWith('layout'));
    listener?.callback({
        payload: {
            surfaceId: config.id,
            generation,
            bottomInset: 84,
            platterHeight: 64,
            platterBottom: 20,
            platterLeft: 20,
            platterWidth: 285,
        },
    });
    const disposal = previous.dispose();
    const successorLayout = vi.fn();
    mounted(anchor(), {...config, onLayout: successorLayout});
    // Synchronous: a native acknowledgement on a later frame would first paint the HTML size.
    expect(successorLayout).toHaveBeenLastCalledWith({
        bottomInset: 84,
        platter: {height: 64, bottom: 20, left: 20, width: 285},
    });
    await disposal;
    await vi.waitFor(() => expect(setCalls()).toHaveLength(3));
    expect(successorLayout).toHaveBeenLastCalledWith({
        bottomInset: 84,
        platter: {height: 64, bottom: 20, left: 20, width: 285},
    });
});

it('does not acknowledge a predecessor whose remove command has already started', async () => {
    const firstActive = vi.fn();
    const first = mounted(anchor(), {...options('late-remove'), onActiveChange: firstActive});
    await vi.waitFor(() => expect(firstActive).toHaveBeenLastCalledWith(true));
    let completeRemoval: () => void = () => {
        throw new Error('No removal started');
    };
    bridge.invoke.mockImplementationOnce(
        () =>
            new Promise((resolve) => {
                completeRemoval = () => resolve({});
                pending.push(completeRemoval);
            }),
    );
    const disposal = first.dispose();
    await vi.waitFor(() =>
        expect(bridge.invoke.mock.calls.some(([name]) => name.endsWith('remove_navigation'))).toBe(
            true,
        ),
    );
    const active = vi.fn();
    mounted(anchor(), {...options('late-remove'), onActiveChange: active});
    expect(active).not.toHaveBeenCalledWith(true);
    completeRemoval();
    await disposal;
    await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith(true));
});
it('delivers native picker hover to its active owner and ignores blocked or disposed controls', async () => {
    const hover = vi.fn(),
        active = vi.fn();
    const config = {
        ...options('picker-hover'),
        items: [
            {
                id: 'button',
                title: 'Choices',
                symbol: 'line.3.horizontal.decrease',
                picker: {title: 'Choices', multiple: false, items: []},
            },
        ],
        onHover: hover,
        onActiveChange: active,
    };
    const controller = mounted(anchor(), config);
    await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith(true));
    const listener = listeners.find((entry) => entry.name.endsWith('hover'));
    if (!listener) throw new Error('Hover listener was not registered');
    listener.callback({payload: {surfaceId: config.id, itemId: 'button', entered: true}});
    listener.callback({payload: {surfaceId: config.id, itemId: 'button', entered: false}});
    expect(hover.mock.calls).toEqual([[true], [false]]);
    controller.update({...config, blocked: true});
    listener.callback({payload: {surfaceId: config.id, itemId: 'button', entered: true}});
    await controller.dispose();
    listener.callback({payload: {surfaceId: config.id, itemId: 'button', entered: true}});
    expect(hover).toHaveBeenCalledTimes(2);
});
it('reports a subscriber failure without dropping another subscriber event', async () => {
    const error = new Error('Subscriber failed');
    const report = vi.fn();
    vi.stubGlobal('reportError', report);
    const received = vi.fn();
    const removers = await Promise.all([
        onAction(() => {
            throw error;
        }),
        onAction(received),
    ]);
    try {
        const action = listeners.find((entry) => entry.name.endsWith('action'));
        if (!action) throw new Error('Action listener was not registered');
        const payload = {surfaceId: 'one', itemId: 'button'};
        action.callback({payload});
        expect(report).toHaveBeenCalledWith(error);
        expect(received).toHaveBeenCalledWith(payload);
    } finally {
        for (const remove of removers) remove();
    }
});
it('releases partial listener setup after failure and allows a clean remount', async () => {
    let rejectHover = true;
    bridge.listen.mockImplementation(async (name, callback) => {
        if (name.endsWith('hover') && rejectHover) {
            rejectHover = false;
            throw new Error('Detached webview');
        }
        return register(name, callback);
    });
    const first = mounted(anchor(), options('retry'));
    await vi.waitFor(() =>
        expect(
            listeners.every((entry) => entry.remove.mock.calls.length === 1) &&
                listeners.length === 3,
        ).toBe(true),
    );
    expect(setCalls()).toHaveLength(0);
    await first.dispose();
    const active = vi.fn();
    mounted(anchor(), {...options('retry'), onActiveChange: active});
    await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith(true));
    expect(bridge.listen).toHaveBeenCalledTimes(8);
});
it('disposes pending registration and ignores late events without allocating controls', async () => {
    bridge.listen.mockImplementation(
        (name, callback) =>
            new Promise((resolve) => pending.push(() => resolve(register(name, callback)))),
    );
    const config = options('cancelled'),
        active = vi.fn();
    const controller = mounted(anchor(), {...config, onActiveChange: active});
    await vi.waitFor(() => expect(bridge.listen).toHaveBeenCalledTimes(4));
    const disposal = controller.dispose();
    for (const resolve of pending.splice(0)) resolve();
    await disposal;
    expect(setCalls()).toHaveLength(0);
    expect(active).not.toHaveBeenCalled();
    for (const listener of listeners)
        listener.callback({payload: {surfaceId: 'cancelled', itemId: 'button'}});
    expect(config.onAction).not.toHaveBeenCalled();
    expect(listeners.every((entry) => entry.remove.mock.calls.length === 1)).toBe(true);
});
it('defers an initially hidden control until visible, but still initializes a zero-height phone tab bar', async () => {
    const node = anchor(true),
        config = options('hidden'),
        active = vi.fn();
    const controller = mounted(node, {...config, onActiveChange: active});
    await vi.waitFor(() => expect(bridge.listen).toHaveBeenCalledTimes(4));
    await Promise.resolve();
    await Promise.resolve();
    expect(setCalls()).toHaveLength(0);
    if (!node.parentElement) throw new Error('Anchor parent was removed');
    node.parentElement.hidden = false;
    controller.update({...config, onActiveChange: active});
    drainFrames();
    await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith(true));
    const tab = anchor();
    tab.getBoundingClientRect = () => new DOMRect(0, 600, 400, 0);
    mounted(tab, {...options('tabs'), presentation: 'tabBar'});
    await vi.waitFor(() =>
        expect(setCalls().some(([, args]) => args.navigation.id === 'tabs')).toBe(true),
    );
});
it('recovers a tab bar after a rejected hidden update without retrying the same failed payload', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const layout = vi.fn();
    const config = {...options('recover-tabs'), presentation: 'tabBar' as const, onLayout: layout};
    const active = vi.fn();
    bridge.invoke.mockImplementation(async (name, args) => {
        if (name.endsWith('set_navigation') && !args.navigation.visible)
            throw new Error('System tab bar layout is not ready');
        return {...capabilities, bottomInset: 83};
    });
    const controller = mounted(anchor(), {...config, onActiveChange: active});
    try {
        await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith(true));
        controller.update({...config, blocked: true, onActiveChange: active});
        drainFrames();
        await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith(false));
        expect(warning).toHaveBeenCalledTimes(1);
        for (const listener of listeners.filter((entry) => entry.name.endsWith('layout')))
            listener.callback({payload: {surfaceId: config.id, bottomInset: 123}});
        expect(layout).toHaveBeenLastCalledWith({bottomInset: 0});
        const failedCalls = setCalls().length;
        controller.update({...config, blocked: true, onActiveChange: active});
        drainFrames();
        await Promise.resolve();
        await Promise.resolve();
        expect(setCalls()).toHaveLength(failedCalls);
        controller.update({...config, blocked: false, onActiveChange: active});
        drainFrames();
        await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith(true));
        expect(setCalls()).toHaveLength(failedCalls + 1);
        expect(setCalls().at(-1)?.[1].navigation.visible).toBe(true);
    } finally {
        warning.mockRestore();
    }
});
it('restores original tab artwork and compact semantics after a modal hides the bar', async () => {
    const image =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg==';
    const active = vi.fn();
    const getItemImage = vi.fn(async () => image);
    const config = {
        ...options('artwork-tabs'),
        presentation: 'tabBar' as const,
        compact: true,
        getItemImage,
        onActiveChange: active,
    };
    const controller = mounted(anchor(), config);
    await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith(true));
    controller.update({...config, blocked: true});
    drainFrames();
    await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith(false));
    controller.update(config);
    drainFrames();
    await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith(true));
    expect(setCalls().at(-1)?.[1].navigation).toMatchObject({
        visible: true,
        compact: true,
        items: [{id: 'button', image, title: 'Button'}],
    });
    // Blocking and unblocking keep the same items: the decoded icon is reused, not read again.
    expect(getItemImage).toHaveBeenCalledTimes(1);
    controller.update({...config, items: [...config.items]});
    drainFrames();
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalledTimes(2));
});
it('hides a previous generation even when its allocation finishes after a hidden replacement mounts', async () => {
    let acknowledge: (() => void) | undefined;
    bridge.invoke.mockImplementation((name) =>
        name.endsWith('set_navigation') && !acknowledge
            ? new Promise((resolve) => {
                  acknowledge = () => resolve(capabilities);
                  pending.push(() => acknowledge?.());
              })
            : Promise.resolve(capabilities),
    );
    const first = mounted(anchor(), options('replace'));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    mounted(anchor(true), options('replace'));
    if (!acknowledge) throw new Error('Native allocation has not started');
    acknowledge();
    await vi.waitFor(() => expect(setCalls()).toHaveLength(2));
    expect(setCalls()[1][1].navigation.visible).toBe(false);
    await first.dispose();
    expect(
        bridge.invoke.mock.calls.filter(([name]) => name.endsWith('remove_navigation')),
    ).toHaveLength(0);
});

it('retains an inert background surface without accepting native actions', async () => {
    const node = anchor();
    node.parentElement!.inert = true;
    node.parentElement!.setAttribute('inert', '');
    const config = {...options('background'), interactive: false, onActiveChange: vi.fn()};
    const controller = mounted(node, config);
    await vi.waitFor(() => expect(config.onActiveChange).toHaveBeenLastCalledWith(true));
    expect(setCalls().at(-1)?.[1].navigation).toMatchObject({visible: true, interactive: false});
    const action = listeners.find((entry) => entry.name.endsWith('action'))!;
    action.callback({payload: {surfaceId: 'background', itemId: 'button'}});
    expect(config.onAction).not.toHaveBeenCalled();
    controller.update({...config, blocked: true});
    drainFrames();
    await vi.waitFor(() => expect(config.onActiveChange).toHaveBeenLastCalledWith(false));
    node.parentElement!.removeAttribute('inert');
    controller.update({...config, interactive: true});
    drainFrames();
    await vi.waitFor(() => expect(config.onActiveChange).toHaveBeenLastCalledWith(true));
    action.callback({payload: {surfaceId: 'background', itemId: 'button'}});
    expect(config.onAction).toHaveBeenCalledOnce();
});

it('keeps the native host visible when the background becomes inert before policy updates', async () => {
    const node = anchor();
    const config = {
        ...options('modal-background'),
        getItemImage: vi.fn(),
        onActiveChange: vi.fn(),
    };
    const controller = mounted(node, config);
    await vi.waitFor(() => expect(config.onActiveChange).toHaveBeenLastCalledWith(true));
    const action = listeners.find((entry) => entry.name.endsWith('action'))!;
    const press = () => action.callback({payload: {surfaceId: config.id, itemId: 'button'}});

    node.parentElement!.setAttribute('inert', '');
    press();
    expect(config.onAction).not.toHaveBeenCalled();
    await Promise.resolve();
    drainFrames();
    await vi.waitFor(() =>
        expect(setCalls().at(-1)?.[1].navigation).toMatchObject({
            visible: true,
            interactive: false,
        }),
    );

    controller.update({...config, interactive: false, dimmed: true});
    drainFrames();
    await vi.waitFor(() => expect(setCalls().at(-1)?.[1].navigation.dimmed).toBe(true));
    node.parentElement!.removeAttribute('inert');
    controller.update(config);
    drainFrames();
    await vi.waitFor(() =>
        expect(setCalls().at(-1)?.[1].navigation).toMatchObject({visible: true, interactive: true}),
    );
    press();
    expect(config.onAction).toHaveBeenCalledOnce();
    expect(config.onActiveChange.mock.calls).toEqual([[true]]);
    expect(config.getItemImage).toHaveBeenCalledOnce();
});

it('keeps viewport-edge clipping native while respecting inner scroll clipping', async () => {
    const node = anchor();
    node.getBoundingClientRect = () => new DOMRect(innerWidth - 20, 20, 80, 40);
    document.documentElement.style.overflowX = 'clip';
    document.documentElement.getBoundingClientRect = () =>
        new DOMRect(0, 0, innerWidth, innerHeight);
    const config = {...options('edge'), onActiveChange: vi.fn()};
    const controller = mounted(node, config);
    await vi.waitFor(() => expect(config.onActiveChange).toHaveBeenLastCalledWith(true));
    node.parentElement!.style.overflowX = 'hidden';
    node.parentElement!.getBoundingClientRect = () => new DOMRect(innerWidth - 10, 0, 20, 100);
    controller.update(config);
    drainFrames();
    await vi.waitFor(() => expect(config.onActiveChange).toHaveBeenLastCalledWith(false));
    document.documentElement.style.overflowX = '';
    delete (document.documentElement as Partial<HTMLElement>).getBoundingClientRect;
});

it('moves a presentation mask and dim without replacing the native control', async () => {
    bridge.invoke.mockResolvedValue({...capabilities, moves: true});
    const node = anchor();
    node.parentElement!.dataset.nativeClip = '';
    node.parentElement!.getBoundingClientRect = () => new DOMRect(6, 10, 80, 400);
    let dimProgress = 0;
    let bottom = 400;
    const config = {
        ...options('sheet-crop'),
        getPresentation: () => ({dimProgress, clip: {x: 0, y: 0, width: 600, height: bottom}}),
        getItemImage: vi.fn(),
        onActiveChange: vi.fn(),
    };
    mounted(node, config);
    await vi.waitFor(() => expect(config.onActiveChange).toHaveBeenLastCalledWith(true));
    dimProgress = 0.5;
    bottom = 8;
    syncNavigationPresentation();
    const moves = bridge.invoke.mock.calls.filter(([name]) => name.endsWith('move_navigation'));
    expect(moves.at(-1)?.[1].movement).toMatchObject({
        dimProgress: 0.5,
        clip: {x: 6, y: 10, width: 80, height: 0},
    });
    expect(setCalls()).toHaveLength(1);
    expect(config.onActiveChange.mock.calls).toEqual([[true]]);
    expect(config.getItemImage).toHaveBeenCalledOnce();
});

it('fades with its page without replacing the native control', async () => {
    bridge.invoke.mockResolvedValue({...capabilities, moves: true});
    const node = anchor();
    const config = {...options('menu-fade'), getItemImage: vi.fn(), onActiveChange: vi.fn()};
    mounted(node, config);
    await vi.waitFor(() => expect(config.onActiveChange).toHaveBeenLastCalledWith(true));
    const lastMove = () =>
        bridge.invoke.mock.calls.filter(([name]) => name.endsWith('move_navigation')).at(-1)?.[1]
            .movement;
    node.parentElement!.dataset.nativeFade = '0.4';
    syncNavigationPresentation();
    expect(lastMove()).toMatchObject({fade: 0.4});
    delete node.parentElement!.dataset.nativeFade;
    syncNavigationPresentation();
    expect(lastMove().fade).toBeUndefined();
    expect(setCalls()).toHaveLength(1);
});

it('sends the final back-navigation position and clip before observers run', async () => {
    bridge.invoke.mockResolvedValue({...capabilities, moves: true});
    const node = anchor();
    let x = -20;
    let clipWidth = 200;
    node.getBoundingClientRect = () => new DOMRect(x, 20, 40, 40);
    node.parentElement!.dataset.nativeClip = '';
    node.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, clipWidth, 400);
    const config = {...options('back-final-frame'), onActiveChange: vi.fn()};
    mounted(node, config);
    await vi.waitFor(() => expect(config.onActiveChange).toHaveBeenLastCalledWith(true));

    x = 10;
    clipWidth = 600;
    syncNavigationPresentation();

    const moves = bridge.invoke.mock.calls.filter(([name]) => name.endsWith('move_navigation'));
    expect(moves.at(-1)?.[1].movement).toMatchObject({
        frame: {x: 10, y: 20, width: 40, height: 40},
        clip: {x: 0, y: 0, width: 600, height: 400},
    });
    expect(setCalls()).toHaveLength(1);
});

it('reveals a native header action group at the same edge as the previous screen', async () => {
    bridge.invoke.mockResolvedValue({...capabilities, header: true, moves: true});
    const node = anchor();
    node.dataset.nativeHeaderSlot = 'back-header';
    const group = document.createElement('span');
    group.dataset.nativeHeaderActionGroup = '';
    group.getBoundingClientRect = () => new DOMRect(270, 20, 100, 44);
    node.append(group);
    const region = node.parentElement!;
    region.dataset.nativeClip = '';
    region.dataset.backUnderlay = '';
    let revealWidth = 320;
    region.getBoundingClientRect = () => new DOMRect(0, 0, revealWidth, 844);
    const config = {
        ...options('back-header'),
        presentation: 'header' as const,
        header: {title: 'Assistant'},
        onActiveChange: vi.fn(),
    };
    mounted(node, config);
    await vi.waitFor(() => expect(config.onActiveChange).toHaveBeenLastCalledWith(true));
    expect(setCalls().at(-1)?.[1].navigation.clip.width).toBe(320);

    for (const width of [350, 390, 0]) {
        revealWidth = width;
        syncNavigationPresentation();
        const lastMove = bridge.invoke.mock.calls.findLast(([name]) =>
            name.endsWith('move_navigation'),
        );
        expect(lastMove?.[1].movement.clip.width).toBe(width);
    }
    expect(setCalls()).toHaveLength(1);
});

it('replays the final presentation after an in-flight resize without restoring old geometry', async () => {
    bridge.invoke.mockResolvedValue({...capabilities, moves: true});
    const node = anchor();
    let width = 40;
    let dimProgress = 0;
    node.getBoundingClientRect = () => new DOMRect(10, 20, width, 40);
    const config = {
        ...options('pending-resize'),
        getPresentation: () => ({dimProgress}),
        onLayout: vi.fn(),
    };
    const controller = mounted(node, config);
    await vi.waitFor(() => expect(config.onLayout).toHaveBeenCalledOnce());
    let finishResize: () => void = () => {
        throw new Error('Missing pending resize');
    };
    bridge.invoke.mockImplementation(async (name: string) => {
        if (name.endsWith('set_navigation')) {
            return new Promise((resolve) => {
                finishResize = () => resolve(capabilities);
                pending.push(finishResize);
            });
        }
        return capabilities;
    });
    width = 200;
    controller.update({...config});
    drainFrames();
    await vi.waitFor(() => expect(setCalls()).toHaveLength(2));
    const resize = setCalls()[1][1].navigation;
    expect(resize.frame.width).toBe(200);
    dimProgress = 1;
    syncNavigationPresentation();
    const moveCalls = () =>
        bridge.invoke.mock.calls.filter(([name]) => name.endsWith('move_navigation'));
    expect(moveCalls()).toHaveLength(0);
    drainFrames();
    finishResize();
    await vi.waitFor(() => expect(config.onLayout).toHaveBeenCalledTimes(2));
    drainFrames();
    await vi.waitFor(() => expect(moveCalls()).toHaveLength(1));
    const movement = moveCalls()[0][1].movement;
    expect(movement).toMatchObject({frame: {width: 200}, dimProgress: 1});
    expect(movement.sequence).toBeGreaterThan(resize.sequence);
    expect(setCalls()).toHaveLength(2);
});

it('tracks finite CSS motion frames and stops scheduling when motion settles', async () => {
    const node = anchor();
    const parent = node.parentElement!;
    let x = 10;
    let running = true;
    node.getBoundingClientRect = () => new DOMRect(x, 20, 40, 40);
    parent.getAnimations = () => (running ? [{playState: 'running'} as Animation] : []);
    const config = {...options('moving'), onActiveChange: vi.fn()};
    mounted(node, config);
    await vi.waitFor(() => expect(config.onActiveChange).toHaveBeenLastCalledWith(true));
    parent.dispatchEvent(new Event('transitionrun', {bubbles: true}));
    drainFrames();
    await vi.waitFor(() => expect(setCalls().at(-1)?.[1].navigation.frame.x).toBe(10));
    x = 160;
    drainFrames();
    drainFrames();
    await vi.waitFor(() => expect(setCalls().at(-1)?.[1].navigation.frame.x).toBe(160));
    x = 320;
    running = false;
    drainFrames();
    drainFrames();
    await vi.waitFor(() => expect(setCalls().at(-1)?.[1].navigation.frame.x).toBe(320));
    drainFrames();
    expect(frames).toHaveLength(0);
    expect(config.onActiveChange.mock.calls).toEqual([[true]]);
});

it('coalesces layout feedback into the next frame while CSS geometry changes', async () => {
    const node = anchor();
    let x = 10;
    let feedback = false;
    let controller: ReturnType<typeof mountNavigation>;
    node.getBoundingClientRect = () => new DOMRect(x, 20, 40, 40);
    const config = {
        ...options('layout-feedback'),
        onLayout: () => {
            if (feedback && x < 60) {
                x += 10;
                controller.update({...config});
            }
        },
    };
    controller = mounted(node, config);
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    feedback = true;
    x = 20;
    controller.update({...config});
    drainFrames();
    await vi.waitFor(() => expect(setCalls().length).toBeGreaterThanOrEqual(2));
    expect(setCalls()).toHaveLength(2);
    expect(setCalls().at(-1)?.[1].navigation.frame.x).toBe(20);
    drainFrames();
    await vi.waitFor(() => expect(setCalls().length).toBeGreaterThanOrEqual(3));
    expect(setCalls()).toHaveLength(3);
    expect(setCalls().at(-1)?.[1].navigation.frame.x).toBe(30);
});

it('reuses decoded artwork during transform motion and refreshes it for paint transitions', async () => {
    const node = anchor();
    let x = 10;
    node.getBoundingClientRect = () => new DOMRect(x, 20, 40, 40);
    const getItemImage = vi.fn(() => undefined);
    mounted(node, {...options('transform-artwork'), getItemImage});
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    x = 50;
    node.parentElement!.dispatchEvent(
        Object.assign(new Event('transitionrun', {bubbles: true}), {propertyName: 'transform'}),
    );
    drainFrames();
    await vi.waitFor(() => expect(setCalls().at(-1)?.[1].navigation.frame.x).toBe(50));
    expect(getItemImage).toHaveBeenCalledOnce();
    x = 60;
    node.parentElement!.dispatchEvent(
        Object.assign(new Event('transitionrun', {bubbles: true}), {propertyName: 'color'}),
    );
    drainFrames();
    await vi.waitFor(() => expect(setCalls().at(-1)?.[1].navigation.frame.x).toBe(60));
    expect(getItemImage).toHaveBeenCalledTimes(2);
});

it('rejects an old event after full disposal and recreation of the same slot', async () => {
    const firstConfig = {...options('recreated-slot'), onActiveChange: vi.fn()};
    const first = mounted(anchor(), firstConfig);
    await vi.waitFor(() => expect(firstConfig.onActiveChange).toHaveBeenLastCalledWith(true));
    const oldGeneration = setCalls().at(-1)![1].navigation.generation;
    await first.dispose();
    const nextConfig = {...options('recreated-slot'), onActiveChange: vi.fn()};
    mounted(anchor(), nextConfig);
    await vi.waitFor(() => expect(nextConfig.onActiveChange).toHaveBeenLastCalledWith(true));
    const generation = setCalls().at(-1)![1].navigation.generation;
    expect(generation).toBeGreaterThan(oldGeneration);
    const action = listeners.findLast((entry) => entry.name.endsWith('action'))!;
    action.callback({
        payload: {surfaceId: nextConfig.id, itemId: 'button', generation: oldGeneration},
    });
    expect(nextConfig.onAction).not.toHaveBeenCalled();
    action.callback({payload: {surfaceId: nextConfig.id, itemId: 'button', generation}});
    expect(nextConfig.onAction).toHaveBeenCalledOnce();
});
it('sends intrinsic header items without DOM controls and dispatches title actions', async () => {
    bridge.invoke.mockResolvedValue({...capabilities, header: true});
    const node = anchor();
    node.removeAttribute('data-native-glass-item');
    const onAction = vi.fn();
    mounted(node, {
        id: 'semantic-header',
        presentation: 'header',
        header: {title: 'Board', titleActionId: 'title'},
        items: [{id: 'back', title: 'Back', symbol: 'chevron.left', placement: 'leading'}],
        onAction,
    });
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    const navigation = setCalls()[0][1].navigation;
    expect(navigation.header.title).toBe('Board');
    expect(navigation.items.map((item: {id: string}) => item.id)).toEqual(['back']);
    listeners
        .find((entry) => entry.name.endsWith('action'))
        ?.callback({
            payload: {
                surfaceId: 'semantic-header',
                itemId: 'title',
                generation: navigation.generation,
            },
        });
    expect(onAction).toHaveBeenCalledOnce();
});
it('delivers a terminal search event after its semantic item is removed', async () => {
    bridge.invoke.mockResolvedValue({...capabilities, header: true});
    const node = anchor();
    const onSearchFocusChange = vi.fn();
    const config = {
        ...options('search-removal'),
        presentation: 'header' as const,
        header: {title: 'Board'},
        items: [{id: 'search', title: 'Search', symbol: 'magnifyingglass', search: {value: ''}}],
        onSearchFocusChange,
    };
    const controller = mounted(node, config);
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    const generation = setCalls()[0][1].navigation.generation;
    const input = listeners.find((entry) => entry.name.endsWith('input'));
    input?.callback({
        payload: {
            surfaceId: 'search-removal',
            itemId: 'search',
            generation,
            type: 'searchFocusChange',
            focused: true,
        },
    });
    controller.update({...config, items: []});
    input?.callback({
        payload: {
            surfaceId: 'search-removal',
            itemId: 'search',
            generation,
            type: 'searchFocusChange',
            focused: false,
        },
    });
    expect(onSearchFocusChange).toHaveBeenCalledTimes(2);
});
it('mounts an iOS tab bar on iPad', async () => {
    bridge.invoke.mockResolvedValue({...capabilities, phone: false});
    mounted(anchor(), {...options('tablet-tab'), presentation: 'tabBar'});
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    expect(setCalls()[0][1].navigation.presentation).toBe('tabBar');
});
