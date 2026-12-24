import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {
    acquirePresentation,
    focusElement,
    mountNavigation,
    prepareMenuGesture,
    whenNativeIdle,
} from '../guest-js/api.js';
import {presentationIdFor} from '../guest-js/presentations.js';

const bridge = vi.hoisted(() => ({invoke: vi.fn(), listen: vi.fn(), native: true}));
vi.mock('@tauri-apps/api/core', () => ({isTauri: () => bridge.native, invoke: bridge.invoke}));
vi.mock('@tauri-apps/api/webview', () => ({
    getCurrentWebview: () => ({label: 'main', listen: bridge.listen}),
}));
const capabilities = {available: true, platform: 'ios', phone: true, moves: true};
const presentations: Array<Awaited<ReturnType<typeof acquirePresentation>>> = [];
const controllers: Array<ReturnType<typeof mountNavigation>> = [];
let frame: HTMLIFrameElement;
let child: Window & typeof globalThis;
let closeChild: ReturnType<typeof vi.fn<() => void>>;
let frames: FrameRequestCallback[];
const acquire = async () => {
    const result = await acquirePresentation();
    presentations.push(result);
    return result;
};
beforeEach(() => {
    bridge.native = true;
    bridge.invoke.mockReset().mockResolvedValue(capabilities);
    bridge.listen.mockReset().mockResolvedValue(vi.fn());
    frame = document.createElement('iframe');
    document.body.append(frame);
    child = frame.contentWindow as Window & typeof globalThis;
    closeChild = vi.fn<() => void>();
    vi.spyOn(child, 'close').mockImplementation(() => {
        closeChild();
    });
    vi.spyOn(window, 'open').mockReturnValue(child);
    frames = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
        frames.push(callback);
        return frames.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
    child.requestAnimationFrame = vi.fn(() => 1);
    child.cancelAnimationFrame = vi.fn();
    child.ResizeObserver = class {
        observe() {}
        disconnect() {}
        unobserve() {}
    };
});
afterEach(async () => {
    for (const controller of controllers.splice(0)) await controller.dispose();
    for (const presentation of presentations.splice(0))
        await presentation.close().catch(() => undefined);
    frame.remove();
    document.head.querySelectorAll('[data-presentation-test]').forEach((node) => node.remove());
    document.documentElement.removeAttribute('data-presentation-test');
    vi.restoreAllMocks();
});

it('prepares a retained same-origin document with live styles and theme before showing it', async () => {
    const style = document.createElement('style');
    style.dataset.presentationTest = '';
    style.textContent = ':root { --presentation-test: red; }';
    const meta = document.createElement('meta');
    meta.dataset.presentationTest = '';
    meta.name = 'viewport';
    meta.content = 'width=device-width,initial-scale=1';
    document.head.append(style, meta);
    document.documentElement.dataset.presentationTest = 'dark';
    const presentation = await acquire();
    expect(bridge.invoke.mock.calls[0]).toEqual([
        'plugin:native-glass|prepare_presentation',
        {id: presentation.id},
    ]);
    expect(window.open).toHaveBeenCalledWith(
        `about:blank#native-glass-${presentation.id}`,
        '_blank',
    );
    expect(presentation.document).toBe(child.document);
    expect(presentationIdFor(child.document)).toBe(presentation.id);
    expect(child.document.querySelector('base')?.href).toBe(document.baseURI);
    expect(child.document.querySelector('meta[name="viewport"]')?.getAttribute('content')).toBe(
        meta.content,
    );
    expect(child.document.querySelector('style')?.textContent).toBe(style.textContent);
    expect(child.document.documentElement.dataset.presentationTest).toBe('dark');
    expect(child.getComputedStyle(child.document.body).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(bridge.invoke.mock.calls.some(([name]) => name.endsWith('show_presentation'))).toBe(
        false,
    );
    style.textContent = ':root { --presentation-test: blue; }';
    child.document.documentElement.dataset.presentationOwner = presentation.id;
    child.document.body.dataset.nativePresentation = '';
    document.documentElement.dataset.presentationTest = 'light';
    await vi.waitFor(() =>
        expect(child.document.querySelector('style')?.textContent).toBe(style.textContent),
    );
    expect(child.document.documentElement.dataset.presentationTest).toBe('light');
    expect(child.document.documentElement.dataset.presentationOwner).toBe(presentation.id);
    expect(child.document.body.hasAttribute('data-native-presentation')).toBe(true);
    await presentation.show();
    await presentation.update({
        frame: {x: 0, y: 40, width: 320, height: 500},
        radius: 24,
        dark: true,
    });
    expect(bridge.invoke).toHaveBeenLastCalledWith(
        'plugin:native-glass|update_presentation',
        expect.objectContaining({
            id: presentation.id,
            radius: 24,
            regions: [],
            viewport: {x: 0, y: 0, width: innerWidth, height: innerHeight},
        }),
    );
    await Promise.all([presentation.close(), presentation.close()]);
    expect(closeChild).toHaveBeenCalledOnce();
    expect(presentationIdFor(child.document)).toBe(presentation.id);
    expect(
        bridge.invoke.mock.calls.filter(([name]) => name.endsWith('close_presentation')),
    ).toHaveLength(1);
    await expect(presentation.show()).rejects.toThrow('closed');
});

it.each(['load', 'error'] as const)(
    'waits for copied CSS and handles its %s outcome',
    async (outcome) => {
        const link = document.createElement('link');
        link.dataset.presentationTest = '';
        link.rel = 'stylesheet';
        link.href = '/presentation-test.css';
        document.head.append(link);
        const resolved = vi.fn();
        const request = acquire().then(resolved);
        const failure = request.catch((error) => error);
        await vi.waitFor(() => expect(child.document.querySelector('link')).not.toBeNull());
        expect(resolved).not.toHaveBeenCalled();
        child.document.querySelector('link')!.dispatchEvent(new child.Event(outcome));
        if (outcome === 'load') {
            await request;
            expect(resolved).toHaveBeenCalledOnce();
        } else {
            expect(await failure).toBeInstanceOf(Error);
            expect(closeChild).toHaveBeenCalledOnce();
            expect(presentationIdFor(child.document)).toBe(bridge.invoke.mock.calls[0][1].id);
            expect(bridge.invoke.mock.calls.at(-1)?.[0]).toBe(
                'plugin:native-glass|close_presentation',
            );
        }
    },
);

it('releases a prepared native host when window creation fails', async () => {
    vi.mocked(window.open).mockReturnValue(null);
    await expect(acquirePresentation()).rejects.toThrow('did not open');
    expect(bridge.invoke.mock.calls.map(([name]) => name)).toEqual([
        'plugin:native-glass|prepare_presentation',
        'plugin:native-glass|close_presentation',
    ]);
});

it('orders overlapping geometry updates even when their acknowledgements return in reverse', async () => {
    const presentation = await acquire();
    const complete: Array<() => void> = [];
    bridge.invoke.mockImplementation((name) =>
        name.endsWith('update_presentation')
            ? new Promise<void>((resolve) => complete.push(resolve))
            : Promise.resolve(),
    );
    const options = {frame: {x: 0, y: 40, width: 320, height: 500}, radius: 24, dark: true};
    const first = presentation.update(options);
    const second = presentation.update({...options, frame: {...options.frame, x: 80}});
    const updates = bridge.invoke.mock.calls.filter(([name]) =>
        name.endsWith('update_presentation'),
    );
    expect(updates.map(([, value]) => value.sequence)).toEqual([1, 2]);
    expect(updates[1][1].frame.x).toBe(80);
    complete[1]();
    await second;
    complete[0]();
    await first;
    const third = presentation.update({...options, frame: {...options.frame, x: 120}});
    expect(bridge.invoke.mock.calls.at(-1)?.[1].sequence).toBe(3);
    complete[2]();
    await third;
});

it('pairs child geometry with its own viewport through keyboard opening and dismissal', async () => {
    const presentation = await acquire();
    Object.defineProperty(child, 'innerWidth', {value: 320});
    Object.defineProperty(child, 'innerHeight', {value: 640});
    const viewport = {offsetLeft: 7, offsetTop: 12, height: 640};
    Object.defineProperty(child, 'visualViewport', {value: viewport, configurable: true});
    expect(child.innerWidth).not.toBe(window.innerWidth);
    const options = {
        frame: {x: 16, y: 40, width: 288, height: 500},
        radius: 24,
        dark: false,
        regions: [{frame: {x: 4, y: 12, width: 80, height: 28}, radius: 8}],
    };
    for (const keyboard of [false, true, false]) {
        viewport.offsetTop = keyboard ? 88 : 12;
        viewport.height = keyboard ? 320 : 640;
        await presentation.update(options);
        expect(bridge.invoke.mock.calls.at(-1)?.[1]).toMatchObject(options);
        expect(bridge.invoke.mock.calls.at(-1)?.[1].viewport).toEqual({
            x: 7,
            y: viewport.offsetTop,
            width: 320,
            height: viewport.height,
        });
    }
    Object.defineProperty(child, 'visualViewport', {value: undefined});
    await presentation.update(options);
    expect(bridge.invoke.mock.calls.at(-1)?.[1].viewport).toEqual({
        x: 0,
        y: 0,
        width: 320,
        height: 640,
    });
    await presentation.update({frame: options.frame, radius: 24, dark: false});
    expect(bridge.invoke.mock.calls.at(-1)?.[1].regions).toEqual([]);
});

it('cancels pending stylesheet readiness when its parent page leaves', async () => {
    const link = document.createElement('link');
    link.dataset.presentationTest = '';
    link.rel = 'stylesheet';
    link.href = '/presentation-test.css';
    document.head.append(link);
    const request = acquirePresentation();
    const failed = request.catch((error) => error);
    await vi.waitFor(() => expect(child.document.querySelector('link')).not.toBeNull());
    window.dispatchEvent(new Event('pagehide'));
    expect(await failed).toBeInstanceOf(Error);
    expect(closeChild).toHaveBeenCalledOnce();
    expect(presentationIdFor(child.document)).toBe(bridge.invoke.mock.calls[0][1].id);
});

it('closes the child and retains its routing identity even if native cleanup fails', async () => {
    const presentation = await acquire();
    bridge.invoke.mockRejectedValueOnce(new Error('Native host already detached'));
    await expect(presentation.close()).rejects.toThrow('detached');
    expect(closeChild).toHaveBeenCalledOnce();
    expect(presentationIdFor(child.document)).toBe(presentation.id);
});

it('cleans up its document after native termination and ignores another presentation closing', async () => {
    const presentation = await acquire();
    window.dispatchEvent(
        new CustomEvent('native-glass:presentation-closed', {detail: {id: 'other'}}),
    );
    expect(presentationIdFor(child.document)).toBe(presentation.id);
    window.dispatchEvent(
        new CustomEvent('native-glass:presentation-closed', {detail: {id: presentation.id}}),
    );
    await vi.waitFor(() => expect(closeChild).toHaveBeenCalledOnce());
    expect(presentationIdFor(child.document)).toBe(presentation.id);
});

it('routes a child menu and its later cancellation to the same presentation', async () => {
    const presentation = await acquire();
    const cancel = prepareMenuGesture(
        {actions: [], cancelTitle: 'Cancel'},
        vi.fn(),
        child.document,
    );
    const sheet = bridge.invoke.mock.calls.at(-1)?.[1].sheet;
    expect(sheet).toMatchObject({presentationId: presentation.id, style: 'menu'});
    await presentation.close();
    cancel();
    expect(bridge.invoke).toHaveBeenLastCalledWith('plugin:native-glass|cancel_menu_gesture', {
        id: sheet.gestureId,
        presentationId: presentation.id,
    });
});

it('sends the corners of the lifted source with its menu', () => {
    const source = document.createElement('div');
    source.style.borderRadius = '18px 18px 4px 18px';
    document.body.append(source);
    prepareMenuGesture({actions: [], cancelTitle: 'Cancel'}, vi.fn(), document, source);
    expect(bridge.invoke.mock.calls.at(-1)?.[1].sheet).toMatchObject({
        previewRadii: [18, 18, 4, 18],
    });
    source.remove();
});

it('keeps late focus, menu and mounted navigation calls on their retired presentation', async () => {
    const presentation = await acquire();
    const anchor = child.document.createElement('button');
    anchor.id = 'retired-focus';
    anchor.dataset.nativeGlassItem = 'retired-action';
    anchor.getBoundingClientRect = () => new child.DOMRect(10, 40, 44, 44);
    child.document.body.append(anchor);
    const active = vi.fn();
    const options = {
        id: 'retired-navigation',
        items: [{id: 'retired-action', title: 'Action', symbol: 'gear'}],
        onAction: vi.fn(),
        onActiveChange: active,
    };
    const controller = mountNavigation(anchor, options);
    controllers.push(controller);
    await vi.waitFor(() => expect(active).toHaveBeenCalledWith(true));
    window.dispatchEvent(
        new CustomEvent('native-glass:presentation-closed', {
            detail: {id: presentation.id},
        }),
    );
    await vi.waitFor(() => expect(closeChild).toHaveBeenCalledOnce());
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    bridge.invoke.mockImplementation((name) =>
        ['set_navigation', 'focus_element', 'present_sheet'].some((command) =>
            name.endsWith(command),
        )
            ? Promise.reject(new Error('Unknown native presentation'))
            : Promise.resolve(capabilities),
    );
    await expect(focusElement(anchor.id, child.document)).rejects.toThrow('Unknown');
    expect(bridge.invoke).toHaveBeenLastCalledWith('plugin:native-glass|focus_element', {
        id: anchor.id,
        presentationId: presentation.id,
    });
    prepareMenuGesture(
        {actions: [{id: 'action', title: 'Action'}], cancelTitle: 'Cancel'},
        vi.fn(),
        child.document,
    );
    expect(bridge.invoke.mock.calls.at(-1)?.[1].sheet.presentationId).toBe(presentation.id);
    controller.update({...options, items: [{...options.items[0], title: 'Updated action'}]});
    for (const callback of frames.splice(0)) callback(0);
    await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith(false));
    const updates = bridge.invoke.mock.calls.filter(([name]) => name.endsWith('set_navigation'));
    expect(updates).toHaveLength(2);
    expect(updates[1][1].navigation.presentationId).toBe(presentation.id);
});

it('finishes hidden child layout feedback without waiting for a busy background', async () => {
    const presentation = await acquire();
    let finishBackground: () => void = () => undefined;
    const background = new Promise<typeof capabilities>((resolve) => {
        finishBackground = () => resolve(capabilities);
    });
    bridge.invoke.mockImplementation((name, args) =>
        name.endsWith('set_navigation') && args.navigation.id === 'scrolling-background'
            ? background
            : Promise.resolve(capabilities),
    );
    const backgroundAnchor = document.createElement('button');
    backgroundAnchor.dataset.nativeGlassItem = 'background-action';
    backgroundAnchor.getBoundingClientRect = () => new DOMRect(10, 20, 44, 44);
    document.body.append(backgroundAnchor);
    controllers.push(
        mountNavigation(backgroundAnchor, {
            id: 'scrolling-background',
            items: [{id: 'background-action', title: 'Background', symbol: 'gear'}],
            onAction: vi.fn(),
        }),
    );
    const backgroundIdle = vi.fn();
    void whenNativeIdle(document).then(backgroundIdle);
    try {
        await vi.waitFor(() =>
            expect(bridge.invoke).toHaveBeenCalledWith(
                'plugin:native-glass|set_navigation',
                expect.objectContaining({
                    navigation: expect.objectContaining({id: 'scrolling-background'}),
                }),
            ),
        );
        const anchor = child.document.createElement('button');
        anchor.dataset.nativeGlassItem = 'hidden-action';
        child.document.body.append(anchor);
        let width = 44;
        let changed = false;
        anchor.getBoundingClientRect = () => new child.DOMRect(10, 40, width, 44);
        let controller: ReturnType<typeof mountNavigation>;
        const options = {
            id: 'hidden-navigation',
            items: [{id: 'hidden-action', title: 'Hidden', symbol: 'gear'}],
            onAction: vi.fn(),
            onLayout: () => {
                if (changed) return;
                changed = true;
                width = 80;
                controller.update({...options});
            },
        };
        controller = mountNavigation(anchor, options);
        controllers.push(controller);
        await vi.waitFor(() => expect(changed).toBe(true));
        const settled = vi.fn();
        void whenNativeIdle(presentation.document).then(settled);
        await Promise.resolve();
        expect(settled).not.toHaveBeenCalled();
        expect(window.requestAnimationFrame).toHaveBeenCalled();
        expect(child.requestAnimationFrame).not.toHaveBeenCalled();
        for (const callback of frames.splice(0)) callback(0);
        await vi.waitFor(() => expect(settled).toHaveBeenCalledOnce());
        const updates = bridge.invoke.mock.calls.filter(
            ([name, args]) => name.endsWith('set_navigation') && args.navigation.id === options.id,
        );
        expect(updates).toHaveLength(2);
        expect(updates[1][1].navigation.frame.width).toBe(80);
        expect(bridge.invoke.mock.calls.some(([name]) => name.endsWith('show_presentation'))).toBe(
            false,
        );
        await presentation.show();
        expect(bridge.invoke.mock.calls.at(-1)?.[0]).toBe('plugin:native-glass|show_presentation');
        expect(backgroundIdle).not.toHaveBeenCalled();
    } finally {
        finishBackground();
        backgroundAnchor.remove();
    }
});

it('measures and observes child anchors in their own realm while using the parent bridge clock', async () => {
    const presentation = await acquire();
    Object.defineProperty(child, 'innerWidth', {value: 320});
    Object.defineProperty(child, 'innerHeight', {value: 640});
    const style = vi.spyOn(child, 'getComputedStyle');
    const parent = child.document.createElement('div');
    const anchor = child.document.createElement('button');
    anchor.id = 'child-focus';
    anchor.dataset.nativeGlassItem = 'child-action';
    anchor.style.fontSize = '22px';
    parent.append(anchor);
    child.document.body.append(parent);
    let x = 10;
    anchor.getBoundingClientRect = () => new child.DOMRect(x, 40, 44, 44);
    const active = vi.fn();
    const controller = mountNavigation(anchor, {
        id: 'child-navigation',
        items: [{id: 'child-action', title: 'Child', symbol: 'gear'}],
        onAction: vi.fn(),
        onActiveChange: active,
    });
    controllers.push(controller);
    await vi.waitFor(() => expect(active).toHaveBeenCalledWith(true));
    const sets = bridge.invoke.mock.calls.filter(([name]) => name.endsWith('set_navigation'));
    expect(sets[0][1].navigation).toMatchObject({
        presentationId: presentation.id,
        viewport: {width: 320, height: 640},
        items: [{fontSize: 22}],
    });
    expect(style).toHaveBeenCalledWith(anchor);
    expect(anchor instanceof Element).toBe(false);
    x = 70;
    parent.style.transform = 'translateX(60px)';
    await vi.waitFor(() =>
        expect(bridge.invoke.mock.calls.some(([name]) => name.endsWith('move_navigation'))).toBe(
            true,
        ),
    );
    const movement = bridge.invoke.mock.calls.findLast(([name]) =>
        name.endsWith('move_navigation'),
    )![1].movement;
    expect(movement.frame.x).toBe(70);
    child.document.dispatchEvent(new child.Event('scroll'));
    expect(window.requestAnimationFrame).toHaveBeenCalled();
    expect(child.requestAnimationFrame).not.toHaveBeenCalled();
    await focusElement(anchor.id, child.document);
    expect(bridge.invoke).toHaveBeenLastCalledWith('plugin:native-glass|focus_element', {
        id: anchor.id,
        presentationId: presentation.id,
    });
    await controller.dispose();
    const requested = vi.mocked(window.requestAnimationFrame).mock.calls.length;
    child.document.dispatchEvent(new child.Event('scroll'));
    expect(window.requestAnimationFrame).toHaveBeenCalledTimes(requested);
});

it('waits for an in-flight native sheet show and dismissal before closing its document', async () => {
    let finishShow!: () => void;
    bridge.invoke.mockImplementation((name: string) =>
        name.endsWith('show_presentation')
            ? new Promise<void>((resolve) => {
                  finishShow = resolve;
              })
            : Promise.resolve(),
    );
    const sheet = {
        mode: 'compact' as const,
        expandable: false,
        dismissible: true,
        controlled: false,
    };
    const presentation = await acquirePresentation({sheet});
    const showing = presentation.show();
    const closing = presentation.close();
    await Promise.resolve();
    expect(bridge.invoke).not.toHaveBeenCalledWith(
        'plugin:native-glass|close_presentation',
        expect.anything(),
    );
    finishShow();
    await showing;
    await vi.waitFor(() =>
        expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|close_presentation', {
            id: presentation.id,
        }),
    );
    expect(closeChild).not.toHaveBeenCalled();
    window.dispatchEvent(
        new CustomEvent('native-glass:presentation-dismissed', {detail: {id: presentation.id}}),
    );
    await closing;
    expect(closeChild).toHaveBeenCalledOnce();
});

it('shows a sheet opened from one that is closing only after that one has left', async () => {
    const sheet = {mode: 'large' as const, expandable: false, dismissible: true, controlled: false};
    const first = await acquirePresentation({sheet});
    await first.show();
    const next = await acquire();
    const closing = first.close();
    const shown = next.show();
    const showCalls = () =>
        bridge.invoke.mock.calls.filter(([name]) => name.endsWith('show_presentation')).length;
    await vi.waitFor(() =>
        expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|close_presentation', {
            id: first.id,
        }),
    );
    expect(showCalls()).toBe(1);
    window.dispatchEvent(
        new CustomEvent('native-glass:presentation-dismissed', {detail: {id: first.id}}),
    );
    await Promise.all([closing, shown]);
    expect(showCalls()).toBe(2);
});
