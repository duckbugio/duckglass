// Tests use the host workspace Vitest runner; it is not a runtime package dependency.
// eslint-disable-next-line import/no-extraneous-dependencies
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {
    declareMotionProperties,
    mountNavigation,
    openPicker,
    prepareMenuGesture,
    presentSheet,
    setNavigation,
    pickDate,
    share,
    whenNativeIdle,
} from '../guest-js/api.js';

const bridge = vi.hoisted(() => ({
    invoke: vi.fn(),
    listeners: [] as Array<{
        name: string;
        callback: (event: {payload: unknown}) => void;
        remove: ReturnType<typeof vi.fn>;
    }>,
}));
vi.mock('@tauri-apps/api/core', () => ({isTauri: () => true, invoke: bridge.invoke}));
vi.mock('@tauri-apps/api/webview', () => ({
    getCurrentWebview: () => ({
        listen: async (name: string, callback: (event: {payload: unknown}) => void) => {
            const remove = vi.fn();
            bridge.listeners.push({name, callback, remove});
            return remove;
        },
    }),
}));
const controllers: Array<ReturnType<typeof mountNavigation>> = [];
const resizeCallbacks: Array<() => void> = [];
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const setCalls = () =>
    bridge.invoke.mock.calls.filter(([name]) => name === 'plugin:native-glass|set_navigation');
const base = {
    id: 'test-input',
    items: [{id: 'field', title: 'Search', symbol: '', search: {value: '', placeholder: 'Search'}}],
    onAction: vi.fn(),
};

it('sends a bounded icon animation once and reuses its key on geometry updates', async () => {
    const png =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg==';
    const animation = {duration: 0.45, frames: [png, png]};
    const navigation = {items: [{id: 'home', imageTemplate: false, animation}]};
    await setNavigation(navigation as never);
    await setNavigation({...navigation, frame: {x: 0, y: 0, width: 390, height: 64}} as never);
    const first = setCalls().at(-2)?.[1].navigation.items[0];
    const second = setCalls().at(-1)?.[1].navigation.items[0];
    expect(first.animation).toEqual(animation);
    expect(second.animationKey).toBe(first.animationKey);
    expect(second.animation).toBeUndefined();
    expect(second.imageTemplate).toBe(false);
    await expect(
        setNavigation({items: [{animation: {...animation, duration: 10}}]} as never),
    ).rejects.toThrow('Invalid native control animation');
    await expect(setNavigation({items: [{imageTemplate: 'false'}]} as never)).rejects.toThrow(
        'Invalid native control imageTemplate',
    );
});
const emit = (payload: object) =>
    bridge.listeners
        .filter((entry) => entry.name === 'native-glass://input')
        .forEach((entry) => entry.callback({payload}));
const setup = () => {
    const anchor = document.createElement('input');
    anchor.dataset.nativeGlassItem = 'field';
    anchor.getBoundingClientRect = () => new DOMRect(10, 20, 240, 40);
    document.body.append(anchor);
    return anchor;
};
beforeEach(() => {
    resizeCallbacks.length = 0;
    bridge.listeners.length = 0;
    bridge.invoke
        .mockReset()
        .mockResolvedValue({available: true, platform: 'macos', liquidGlass: true});
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(callback: () => void) {
                resizeCallbacks.push(callback);
            }
            observe() {}
            disconnect() {}
        },
    );
});
afterEach(async () => {
    for (const controller of controllers.splice(0)) await controller.dispose();
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});
it('keeps the native search active when its HTML fallback was focused, and routes native value/focus events', async () => {
    const anchor = setup();
    anchor.focus();
    const onActiveChange = vi.fn(),
        onSearchChange = vi.fn(),
        onSearchFocusChange = vi.fn();
    controllers.push(
        mountNavigation(anchor, {
            ...base,
            presentation: 'search',
            onActiveChange,
            onSearchChange,
            onSearchFocusChange,
        }),
    );
    await vi.waitFor(() => expect(onActiveChange).toHaveBeenLastCalledWith(true));
    emit({type: 'searchChange', surfaceId: base.id, itemId: 'field', value: 'query', revision: 2});
    emit({type: 'searchFocusChange', surfaceId: base.id, itemId: 'field', focused: true});
    expect(onSearchChange).toHaveBeenCalledWith(
        expect.objectContaining({value: 'query', revision: 2}),
    );
    expect(onSearchFocusChange).toHaveBeenCalledWith(expect.objectContaining({focused: true}));
    emit({type: 'searchChange', surfaceId: 'foreign', itemId: 'field', value: 'wrong'});
    expect(onSearchChange).toHaveBeenCalledTimes(1);
});
it('rejects stale owners and blocked edits but delivers close events and disposes input listeners', async () => {
    const anchor = setup(),
        oldChange = vi.fn(),
        change = vi.fn(),
        closed = vi.fn(),
        active = vi.fn();
    const first = mountNavigation(anchor, {...base, onSearchChange: oldChange});
    controllers.push(first);
    await vi.waitFor(() =>
        expect(
            bridge.listeners.filter((entry) => entry.name === 'native-glass://input'),
        ).toHaveLength(1),
    );
    const options = {
        ...base,
        onSearchChange: change,
        onPickerOpenChange: closed,
        onActiveChange: active,
    };
    const second = mountNavigation(anchor, options);
    controllers.push(second);
    await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith(true));
    // Retained visibility is immediate; edits wait for the new owner's native model acknowledgement.
    await vi.waitFor(() => {
        emit({type: 'searchChange', surfaceId: base.id, itemId: 'field', value: 'new'});
        expect(change).toHaveBeenCalledTimes(1);
    });
    expect(oldChange).not.toHaveBeenCalled();
    second.update({...options, blocked: true});
    emit({type: 'searchChange', surfaceId: base.id, itemId: 'field', value: 'blocked'});
    emit({type: 'pickerOpenChange', surfaceId: base.id, itemId: 'field', open: false});
    expect(change).toHaveBeenCalledTimes(1);
    expect(closed).toHaveBeenCalledTimes(1);
    await first.dispose();
    await second.dispose();
    expect(bridge.listeners.every((entry) => entry.remove.mock.calls.length === 1)).toBe(true);
});
it('requests picker presentation through its owned native control', async () => {
    await openPicker('surface', 'button');
    expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|open_picker', {
        surfaceId: 'surface',
        itemId: 'button',
    });
});

it('validates bounded local picker artwork before native dispatch', async () => {
    const navigation = {
        id: 'artwork',
        frame: {x: 0, y: 0, width: 40, height: 40},
        viewport: {x: 0, y: 0, width: 800, height: 600},
        items: [
            {
                id: 'picker',
                title: 'People',
                symbol: '',
                frame: {x: 0, y: 0, width: 40, height: 40},
                picker: {
                    title: 'People',
                    multiple: true,
                    items: [
                        {
                            id: 'a',
                            title: 'Alice',
                            image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg==',
                        },
                    ],
                },
            },
        ],
    };
    await setNavigation(navigation);
    expect(bridge.invoke).toHaveBeenCalledTimes(1);
    for (const invalid of [
        'https://example.com/avatar.png',
        'data:image/png;base64,invalid',
        `data:image/png;base64,${'A'.repeat(131072)}`,
    ]) {
        navigation.items[0].picker.items[0].image = invalid;
        await expect(setNavigation(navigation)).rejects.toThrow('Invalid native picker PNG image');
    }
    expect(bridge.invoke).toHaveBeenCalledTimes(1);
});

it('rejects a non-boolean action dismissal policy before native dispatch', async () => {
    await expect(
        setNavigation({items: [{picker: {dismissOnAction: 'true', items: []}}]} as never),
    ).rejects.toThrow('Invalid native picker dismissOnAction');
    expect(bridge.invoke).not.toHaveBeenCalled();
});

it('validates native separator flags and forwards boolean separators unchanged', async () => {
    const model = {items: [{picker: {items: [{separatorBefore: true}]}}]};
    await setNavigation(model as never);
    expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|set_navigation', {
        navigation: {...model, sequence: expect.any(Number)},
    });
    await expect(
        setNavigation({items: [{picker: {items: [{separatorBefore: 'true'}]}}]} as never),
    ).rejects.toThrow('Invalid native picker separatorBefore');
    expect(bridge.invoke).toHaveBeenCalledTimes(1);
});

it('preserves destructive menu actions and rejects non-boolean values', async () => {
    const model = {items: [{picker: {items: [{destructive: true}]}}]};
    await setNavigation(model as never);
    expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|set_navigation', {
        navigation: {...model, sequence: expect.any(Number)},
    });
    await expect(
        setNavigation({items: [{picker: {items: [{destructive: 'true'}]}}]} as never),
    ).rejects.toThrow('Invalid native picker destructive');
    expect(bridge.invoke).toHaveBeenCalledTimes(1);
});

it('waits for the original control icon before publishing native geometry', async () => {
    const anchor = setup();
    const pending = Promise.withResolvers<string | undefined>();
    const getItemImage = vi.fn(() => pending.promise);
    const controller = mountNavigation(anchor, {...base, getItemImage});
    controllers.push(controller);
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalled());
    expect(
        bridge.invoke.mock.calls.some(([name]) => name === 'plugin:native-glass|set_navigation'),
    ).toBe(false);
    anchor.getBoundingClientRect = () => new DOMRect(10, 20, 300, 40);
    const image =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg==';
    pending.resolve(image);
    await vi.waitFor(() =>
        expect(bridge.invoke).toHaveBeenCalledWith(
            'plugin:native-glass|set_navigation',
            expect.objectContaining({
                navigation: expect.objectContaining({
                    frame: expect.objectContaining({width: 300}),
                    items: [expect.objectContaining({image})],
                }),
            }),
        ),
    );
});

it('does not mount an icon whose native owner was disposed while decoding', async () => {
    const pending = Promise.withResolvers<string | undefined>();
    const getItemImage = vi.fn(() => pending.promise);
    const controller = mountNavigation(setup(), {...base, getItemImage});
    controllers.push(controller);
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalled());
    const disposed = controller.dispose();
    pending.resolve(undefined);
    await disposed;
    expect(
        bridge.invoke.mock.calls.some(([name]) => name === 'plugin:native-glass|set_navigation'),
    ).toBe(false);
});

it('rejects nonlocal control artwork before native dispatch', async () => {
    await expect(
        setNavigation({items: [{image: 'https://example.com/icon.png'}]} as never),
    ).rejects.toThrow('Invalid native control PNG image');
    expect(bridge.invoke).not.toHaveBeenCalled();
});

it('removes an active surface before a replacement icon finishes decoding', async () => {
    const anchor = setup();
    const controller = mountNavigation(anchor, base);
    controllers.push(controller);
    await vi.waitFor(() =>
        expect(
            bridge.invoke.mock.calls.some(
                ([name]) => name === 'plugin:native-glass|set_navigation',
            ),
        ).toBe(true),
    );
    const pending = Promise.withResolvers<string | undefined>();
    const getItemImage = vi.fn(() => pending.promise);
    controller.update({...base, getItemImage});
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalled());
    await controller.dispose();
    expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|remove_navigation', {
        id: base.id,
    });
    pending.resolve(undefined);
});

it('prioritizes blocking an active surface over pending icon decoding', async () => {
    const controller = mountNavigation(setup(), base);
    controllers.push(controller);
    await vi.waitFor(() =>
        expect(
            bridge.invoke.mock.calls.some(
                ([name]) => name === 'plugin:native-glass|set_navigation',
            ),
        ).toBe(true),
    );
    const pending = Promise.withResolvers<string | undefined>();
    const getItemImage = vi.fn(() => pending.promise);
    controller.update({...base, getItemImage});
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalled());
    controller.update({...base, getItemImage, blocked: true});
    await vi.waitFor(() =>
        expect(bridge.invoke).toHaveBeenCalledWith(
            'plugin:native-glass|set_navigation',
            expect.objectContaining({navigation: expect.objectContaining({visible: false})}),
        ),
    );
    pending.resolve(undefined);
});

it('hides a focused DOM fallback before pending icon decoding finishes', async () => {
    const anchor = setup();
    const controller = mountNavigation(anchor, {...base, presentation: 'buttons'});
    controllers.push(controller);
    await vi.waitFor(() =>
        expect(
            bridge.invoke.mock.calls.some(
                ([name]) => name === 'plugin:native-glass|set_navigation',
            ),
        ).toBe(true),
    );
    const pending = Promise.withResolvers<string | undefined>();
    const getItemImage = vi.fn(() => pending.promise);
    controller.update({...base, presentation: 'buttons', getItemImage});
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalled());
    anchor.focus();
    await vi.waitFor(() =>
        expect(bridge.invoke).toHaveBeenCalledWith(
            'plugin:native-glass|set_navigation',
            expect.objectContaining({navigation: expect.objectContaining({visible: false})}),
        ),
    );
    pending.resolve(undefined);
});

it('ignores sibling list scrolling and reuses artwork when ancestor scrolling moves the control', async () => {
    const anchor = setup();
    const parent = document.createElement('section');
    const sibling = document.createElement('div');
    parent.append(anchor);
    document.body.append(parent, sibling);
    let y = 20;
    const measure = vi.fn(() => new DOMRect(10, y, 240, 40));
    anchor.getBoundingClientRect = measure;
    const getItemImage = vi.fn(() => undefined);
    controllers.push(mountNavigation(anchor, {...base, getItemImage}));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    const reads = measure.mock.calls.length;
    sibling.dispatchEvent(new Event('scroll'));
    await nextFrame();
    await nextFrame();
    expect(measure).toHaveBeenCalledTimes(reads);
    expect(setCalls()).toHaveLength(1);
    expect(getItemImage).toHaveBeenCalledTimes(1);
    y = 5;
    parent.dispatchEvent(new Event('scroll'));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(2));
    expect(setCalls().at(-1)?.[1].navigation.frame.y).toBe(5);
    expect(getItemImage).toHaveBeenCalledTimes(1);
    y = 0;
    document.dispatchEvent(new Event('scroll'));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(3));
    expect(setCalls().at(-1)?.[1].navigation.frame.y).toBe(0);
    expect(getItemImage).toHaveBeenCalledTimes(1);
});

it('invalidates artwork for control and ancestor paint, container size and viewport changes', async () => {
    const anchor = setup();
    const parent = document.createElement('section');
    parent.append(anchor);
    document.body.append(parent);
    const getItemImage = vi.fn(() => undefined);
    controllers.push(mountNavigation(anchor, {...base, getItemImage}));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    anchor.style.color = 'red';
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalledTimes(2));
    parent.className = 'dark-theme';
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalledTimes(3));
    for (const notifyResize of resizeCallbacks) notifyResize();
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalledTimes(4));
    window.dispatchEvent(new Event('resize'));
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalledTimes(5));
});

it('reuses pending artwork across geometry changes and publishes only the latest position', async () => {
    const anchor = setup();
    const pending = Promise.withResolvers<string | undefined>();
    const getItemImage = vi.fn(() => pending.promise);
    controllers.push(mountNavigation(anchor, {...base, getItemImage}));
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalledTimes(1));
    anchor.getBoundingClientRect = () => new DOMRect(50, 80, 240, 40);
    document.dispatchEvent(new Event('scroll'));
    await nextFrame();
    await nextFrame();
    expect(getItemImage).toHaveBeenCalledTimes(1);
    expect(setCalls()).toHaveLength(0);
    pending.resolve(undefined);
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    expect(setCalls()[0][1].navigation.frame).toMatchObject({x: 50, y: 80});
});

it('replaces cached pending artwork on model updates without accepting its late result', async () => {
    const anchor = setup();
    const pending = Promise.withResolvers<string | undefined>();
    const getItemImage = vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValue(undefined);
    const controller = mountNavigation(anchor, {...base, getItemImage});
    controllers.push(controller);
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalledTimes(1));
    controller.update({
        ...base,
        getItemImage,
        items: [{...base.items[0], title: 'Updated search'}],
    });
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    expect(getItemImage).toHaveBeenCalledTimes(2);
    expect(setCalls()[0][1].navigation.items[0].title).toBe('Updated search');
    pending.resolve('invalid late artwork');
    await nextFrame();
    await nextFrame();
    expect(setCalls()).toHaveLength(1);
    expect(setCalls()[0][1].navigation.items[0].image).toBeUndefined();
});

it('validates picker template intent and preserves original-image default', async () => {
    const model = {items: [{picker: {items: [{imageTemplate: true}, {}]}}]};
    await setNavigation(model as never);
    expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|set_navigation', {
        navigation: {...model, sequence: expect.any(Number)},
    });
    await expect(
        setNavigation({items: [{picker: {items: [{imageTemplate: 'true'}]}}]} as never),
    ).rejects.toThrow('Invalid native picker imageTemplate');
    expect(bridge.invoke).toHaveBeenCalledTimes(1);
});

it('forwards bounded unique indicator kinds and rejects invalid native indicators', async () => {
    const model = {items: [{indicators: ['attention', 'accent']}]};
    await setNavigation(model as never);
    expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|set_navigation', {
        navigation: {...model, sequence: expect.any(Number)},
    });
    for (const indicators of [
        ['attention', 'attention'],
        ['unknown'],
        ['attention', 'accent', 'attention'],
        'attention',
        null,
    ])
        await expect(setNavigation({items: [{indicators}]} as never)).rejects.toThrow(
            'Invalid native control indicators',
        );
    expect(bridge.invoke).toHaveBeenCalledTimes(1);
});

it('follows an inline ancestor translation without reading artwork again', async () => {
    const anchor = setup();
    const parent = document.createElement('section');
    parent.append(anchor);
    document.body.append(parent);
    let x = 10;
    anchor.getBoundingClientRect = () => new DOMRect(x, 20, 240, 40);
    const getItemImage = vi.fn(() => undefined);
    controllers.push(mountNavigation(anchor, {...base, getItemImage}));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    x = 60;
    parent.style.transform = 'translateX(50px)';
    await vi.waitFor(() => expect(setCalls()).toHaveLength(2));
    expect(setCalls().at(-1)?.[1].navigation.frame.x).toBe(60);
    expect(getItemImage).toHaveBeenCalledTimes(1);
    parent.style.color = 'red';
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalledTimes(2));
});

it('keeps geometry live through a continuous resize and reads artwork once it settles', async () => {
    const anchor = setup();
    let width = 240;
    anchor.getBoundingClientRect = () => new DOMRect(10, 20, width, 40);
    const getItemImage = vi.fn(() => undefined);
    controllers.push(mountNavigation(anchor, {...base, getItemImage}));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    for (const next of [200, 160, 120]) {
        width = next;
        for (const notifyResize of resizeCallbacks) notifyResize();
        await nextFrame();
        await nextFrame();
    }
    expect(setCalls().at(-1)?.[1].navigation.frame.width).toBe(120);
    expect(getItemImage).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalledTimes(2));
});

it('follows a sibling layout transition until it settles, ignoring paint-only ones', async () => {
    const anchor = setup();
    const sibling = document.createElement('div');
    document.body.append(sibling);
    let x = 10;
    anchor.getBoundingClientRect = () => new DOMRect(x, 20, 240, 40);
    controllers.push(mountNavigation(anchor, base));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    const transition = (propertyName: string) => {
        const event = new Event('transitionrun', {bubbles: true});
        Object.defineProperty(event, 'propertyName', {value: propertyName});
        sibling.dispatchEvent(event);
    };
    let running = true;
    sibling.getAnimations = () => (running ? [{playState: 'running'} as unknown as Animation] : []);
    transition('background-color');
    x = 20;
    await nextFrame();
    await nextFrame();
    expect(setCalls()).toHaveLength(1);
    transition('width');
    await vi.waitFor(() => expect(setCalls().at(-1)?.[1].navigation.frame.x).toBe(20));
    x = 40;
    await vi.waitFor(() => expect(setCalls().at(-1)?.[1].navigation.frame.x).toBe(40));
    running = false;
    await nextFrame();
    await nextFrame();
    await nextFrame();
    const settled = setCalls().length;
    x = 90;
    await nextFrame();
    await nextFrame();
    expect(setCalls()).toHaveLength(settled);
});

const moveCalls = () =>
    bridge.invoke.mock.calls.filter(([name]) => name === 'plugin:native-glass|move_navigation');
const microtasks = async () => {
    await Promise.resolve();
    await Promise.resolve();
};
const movingBridge = (move: () => Promise<unknown> = async () => undefined) =>
    bridge.invoke.mockImplementation(async (name: string) =>
        name === 'plugin:native-glass|move_navigation'
            ? move()
            : {available: true, platform: 'macos', liquidGlass: true, moves: true},
    );
const translatedSurface = () => {
    const anchor = setup();
    const parent = document.createElement('section');
    parent.append(anchor);
    document.body.append(parent);
    const box = {x: 10, width: 240};
    anchor.getBoundingClientRect = () => new DOMRect(box.x, 20, box.width, 40);
    return {anchor, parent, box};
};

it('moves an applied surface in the same frame as an ancestor translation, without its model', async () => {
    movingBridge();
    const {anchor, parent, box} = translatedSurface();
    const getItemImage = vi.fn(() => undefined);
    controllers.push(mountNavigation(anchor, {...base, getItemImage}));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    const applied = setCalls()[0][1].navigation;
    box.x = 60;
    parent.style.transform = 'translateX(50px)';
    // The observer's microtask moves the native host before the next animation frame.
    await microtasks();
    expect(moveCalls()).toHaveLength(1);
    const movement = moveCalls()[0][1].movement;
    expect(movement).toMatchObject({id: base.id, generation: applied.generation, frame: {x: 60}});
    expect(movement.items).toBeUndefined();
    expect(movement.sequence).toBeGreaterThan(applied.sequence);
    await nextFrame();
    await nextFrame();
    expect(setCalls()).toHaveLength(1);
    expect(moveCalls()).toHaveLength(1);
    expect(getItemImage).toHaveBeenCalledTimes(1);
    // A size change is a model change and takes the full path.
    box.width = 200;
    for (const notifyResize of resizeCallbacks) notifyResize();
    await vi.waitFor(() => expect(setCalls()).toHaveLength(2));
    expect(setCalls().at(-1)?.[1].navigation.frame).toMatchObject({x: 60, width: 200});
});

it('moves immediately when the first reveal also invalidates artwork', async () => {
    movingBridge();
    const {anchor, parent, box} = translatedSurface();
    let finishArtwork: ((image: undefined) => void) | undefined;
    const getItemImage = vi
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockImplementation(
            () =>
                new Promise((resolve) => {
                    finishArtwork = resolve;
                }),
        );
    controllers.push(mountNavigation(anchor, {...base, getItemImage}));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    box.x = 60;
    parent.classList.add('revealing');
    parent.style.transform = 'translateX(50px)';
    await microtasks();
    expect(moveCalls()).toHaveLength(1);
    expect(moveCalls()[0][1].movement.frame.x).toBe(60);
    await vi.waitFor(() => expect(getItemImage).toHaveBeenCalledTimes(2));
    // A slow first paint must not hold the geometry, including a reversed gesture.
    for (const x of [90, 35, 10]) {
        box.x = x;
        parent.style.transform = `translateX(${x - 10}px)`;
        await microtasks();
        expect(moveCalls().at(-1)?.[1].movement.frame.x).toBe(x);
    }
    finishArtwork?.(undefined);
    await nextFrame();
    await nextFrame();
    expect(getItemImage).toHaveBeenCalledTimes(2);
});

// A spring offset is fractional, and rects read through it carry float noise around the layout
// grid (239.99997 for 240). Noise is not a model change: every frame still moves natively.
it('keeps moving natively through float noise from a fractional translation', async () => {
    movingBridge();
    const {anchor, parent, box} = translatedSurface();
    const getItemImage = vi.fn(() => undefined);
    controllers.push(mountNavigation(anchor, {...base, getItemImage}));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    const frames: Array<[number, number]> = [
        [39.203484, 239.99997],
        [149.85817, 240.00002],
        [252.79268, 239.99999],
    ];
    for (const [index, [x, width]] of frames.entries()) {
        box.x = 10 + x;
        box.width = width;
        parent.style.transform = `translateX(${x}px)`;
        await microtasks();
        expect(moveCalls()).toHaveLength(index + 1);
        await nextFrame();
        await nextFrame();
    }
    expect(setCalls()).toHaveLength(1);
    expect(getItemImage).toHaveBeenCalledTimes(1);
    // Positions stay on the 1/64 px layout grid: 262.79268 lands on 262.796875.
    expect(moveCalls().at(-1)?.[1].movement.frame).toMatchObject({x: 262.796875, width: 240});
});

it('moves with a reveal that also writes corner radius, a transition override and declared progress', async () => {
    movingBridge();
    declareMotionProperties('--reveal-progress');
    const {anchor, parent, box} = translatedSurface();
    const getItemImage = vi.fn(() => undefined);
    controllers.push(mountNavigation(anchor, {...base, getItemImage}));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    const root = document.documentElement;
    try {
        for (const [index, x] of [30, 60, 90].entries()) {
            box.x = 10 + x;
            parent.style.setProperty('transition', 'none');
            parent.style.setProperty('transform', `translateX(${x}px)`);
            parent.style.setProperty('border-radius', `${index * 7}px`);
            root.style.setProperty('--reveal-progress', String(x / 90));
            await microtasks();
            expect(moveCalls()).toHaveLength(index + 1);
            expect(moveCalls().at(-1)?.[1].movement.frame.x).toBe(10 + x);
        }
        await nextFrame();
        await nextFrame();
        expect(setCalls()).toHaveLength(1);
        expect(getItemImage).toHaveBeenCalledTimes(1);
        // An undeclared variable can carry paint (a color): artwork is read again.
        root.style.setProperty('--reveal-tint', 'red');
        await vi.waitFor(() => expect(getItemImage).toHaveBeenCalledTimes(2));
    } finally {
        root.style.removeProperty('--reveal-progress');
        root.style.removeProperty('--reveal-tint');
    }
});

// A previous screen uncovered by a pop: its controls lie under a region that widens each frame.
const clippedSurface = () => {
    const region = document.createElement('div');
    region.setAttribute('data-native-clip', '');
    region.style.overflow = 'hidden';
    const reveal = {width: 0};
    region.getBoundingClientRect = () => new DOMRect(0, 0, reveal.width, 844);
    const anchor = setup();
    region.append(anchor);
    document.body.append(region);
    return {anchor, region, reveal};
};

it('masks a surface to its clip region and follows the region as movements', async () => {
    movingBridge();
    const {anchor, region, reveal} = clippedSurface();
    const getItemImage = vi.fn(() => undefined);
    controllers.push(mountNavigation(anchor, {...base, getItemImage}));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    // Wholly outside the region, the control stays native under an empty mask.
    expect(setCalls()[0][1].navigation).toMatchObject({
        visible: true,
        clip: {x: 0, y: 0, width: 0, height: 844},
    });
    for (const [index, width] of [40, 120.4, 402].entries()) {
        reveal.width = width;
        region.style.width = `${width}px`;
        await microtasks();
        expect(moveCalls()).toHaveLength(index + 1);
        expect(moveCalls().at(-1)?.[1].movement.clip).toEqual({
            x: 0,
            y: 0,
            width: Math.round(width * 64) / 64,
            height: 844,
        });
    }
    await nextFrame();
    await nextFrame();
    expect(setCalls()).toHaveLength(1);
    expect(getItemImage).toHaveBeenCalledTimes(1);
});

it('hands a clipped host to a same-ID successor where it is now, with the successor mask', async () => {
    movingBridge();
    const {anchor, region, reveal, box} = (() => {
        const surface = clippedSurface();
        const geometry = {x: 10};
        surface.anchor.getBoundingClientRect = () => new DOMRect(geometry.x, 20, 240, 40);
        return {...surface, box: geometry};
    })();
    const first = mountNavigation(anchor, base);
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    const generation = setCalls()[0][1].navigation.generation;
    reveal.width = 300;
    box.x = 70;
    region.style.width = '300px';
    await microtasks();
    expect(moveCalls()).toHaveLength(1);
    // The destination renders in the open page: same surface, no region.
    const successor = setup();
    const disposed = first.dispose();
    controllers.push(mountNavigation(successor, base));
    await vi.waitFor(() => expect(setCalls().length).toBeGreaterThanOrEqual(2));
    // The handoff goes first; the successor's own model follows once its artwork is read.
    const handoff = setCalls()[1][1].navigation;
    expect(handoff.generation).toBeGreaterThan(generation);
    expect(handoff.interactive).toBe(false);
    expect(handoff.frame).toMatchObject({x: 70});
    expect(handoff.clip).toBeUndefined();
    await disposed;
    expect(
        bridge.invoke.mock.calls.some(([name]) => name === 'plugin:native-glass|remove_navigation'),
    ).toBe(false);
});

it('presents a system sheet anchored to its control and resolves with the choice', async () => {
    bridge.invoke.mockResolvedValueOnce('delete').mockResolvedValueOnce(null);
    const sheet = {
        actions: [
            {id: 'rename', title: 'Rename'},
            {id: 'delete', title: 'Delete', destructive: true},
        ],
        cancelTitle: 'Cancel',
        anchor: new DOMRect(340, 180, 32, 32),
    };
    await expect(presentSheet(sheet)).resolves.toBe('delete');
    expect(bridge.invoke).toHaveBeenLastCalledWith('plugin:native-glass|present_sheet', {
        sheet: expect.objectContaining({
            style: 'actionSheet',
            title: null,
            cancelTitle: 'Cancel',
            anchor: {x: 340, y: 180, width: 32, height: 32},
            actions: [
                {
                    id: 'rename',
                    title: 'Rename',
                    destructive: false,
                    disabled: false,
                    preferred: false,
                },
                {
                    id: 'delete',
                    title: 'Delete',
                    destructive: true,
                    disabled: false,
                    preferred: false,
                },
            ],
            viewport: expect.objectContaining({width: window.innerWidth}),
        }),
    });
    // Cancelling, or a dismissal without a choice, resolves with no action.
    await expect(presentSheet({...sheet, style: 'alert', anchor: undefined})).resolves.toBeNull();
    expect(bridge.invoke.mock.lastCall?.[1]).toMatchObject({sheet: {style: 'alert', anchor: null}});

    bridge.invoke.mockResolvedValueOnce(null);
    await expect(
        presentSheet({
            ...sheet,
            style: 'menu',
            actions: [{id: 'rename', title: 'Rename', symbol: 'square.and.pencil'}],
        }),
    ).resolves.toBeNull();
    expect(bridge.invoke.mock.lastCall?.[1]).toMatchObject({
        sheet: {style: 'menu', actions: [{id: 'rename', symbol: 'square.and.pencil'}]},
    });
});

it('arms a context menu and cancels only the matching UIKit gesture', async () => {
    bridge.invoke.mockResolvedValueOnce('rename').mockResolvedValueOnce(null);
    const onChoice = vi.fn();
    const anchor = {x: 0, y: 170, width: 402, height: 56};
    const action = {id: 'rename', title: 'Rename', image: 'data:image/png;base64,fixture'};
    const cancel = prepareMenuGesture(
        {actions: [action], cancelTitle: 'Cancel', anchor},
        onChoice,
    );
    const gestureId = bridge.invoke.mock.lastCall?.[1].sheet.gestureId;
    expect(bridge.invoke).toHaveBeenLastCalledWith('plugin:native-glass|present_sheet', {
        sheet: expect.objectContaining({
            style: 'menu',
            anchor,
            gestureId: expect.any(Number),
            actions: [expect.objectContaining(action)],
        }),
    });
    cancel();
    expect(bridge.invoke).toHaveBeenLastCalledWith('plugin:native-glass|cancel_menu_gesture', {
        id: gestureId,
    });
    await microtasks();
    expect(onChoice).toHaveBeenCalledWith('rename');
});

it('reports native idle once a mounted surface has sent its first model', async () => {
    movingBridge();
    const {anchor} = translatedSurface();
    const idle = vi.fn();
    controllers.push(mountNavigation(anchor, base));
    const waiting = whenNativeIdle().then(idle);
    await microtasks();
    expect(idle).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    await waiting;
    expect(idle).toHaveBeenCalledOnce();
    await expect(whenNativeIdle()).resolves.toBeUndefined();
});

it('serializes an unchanged item model once across geometry frames', async () => {
    movingBridge();
    const {anchor, parent, box} = translatedSurface();
    const title = {reads: 0};
    // The picker stands for a large model: only serialization calls toJSON.
    const picker = {
        title: 'People',
        items: [],
        toJSON() {
            title.reads++;
            return {title: 'People', items: []};
        },
    };
    const options = {...base, items: [{...base.items[0], picker}]};
    const controller = mountNavigation(anchor, options);
    controllers.push(controller);
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    await nextFrame();
    const settled = title.reads;
    for (const x of [20, 40, 60]) {
        box.x = 10 + x;
        parent.style.transform = `translateX(${x}px)`;
        await nextFrame();
        await nextFrame();
    }
    expect(moveCalls()).toHaveLength(3);
    expect(title.reads).toBe(settled);
    // A new options object is a new model.
    controller.update({...options, items: [{...base.items[0], tooltip: 'Find'}]});
    await vi.waitFor(() => expect(setCalls()).toHaveLength(2));
    expect(setCalls().at(-1)?.[1].navigation.items[0].tooltip).toBe('Find');
});

it('falls back to full updates when the native bridge rejects movements', async () => {
    movingBridge(async () => {
        throw new Error('Command move_navigation not found');
    });
    const {anchor, parent, box} = translatedSurface();
    controllers.push(mountNavigation(anchor, base));
    await vi.waitFor(() => expect(setCalls()).toHaveLength(1));
    box.x = 60;
    parent.style.transform = 'translateX(50px)';
    await vi.waitFor(() => expect(setCalls()).toHaveLength(2));
    expect(setCalls().at(-1)?.[1].navigation.frame.x).toBe(60);
    box.x = 90;
    parent.style.transform = 'translateX(80px)';
    await vi.waitFor(() => expect(setCalls()).toHaveLength(3));
    expect(setCalls().at(-1)?.[1].navigation.frame.x).toBe(90);
    expect(moveCalls()).toHaveLength(1);
});

it('hands a lifted menu source back before dismissal completes and after bridge failure', async () => {
    const source = document.createElement('article');
    source.style.setProperty('visibility', 'visible', 'important');
    const choice = vi.fn();
    let finish!: (id: string | null) => void;
    bridge.invoke.mockImplementationOnce(
        () =>
            new Promise((resolve) => {
                finish = resolve;
            }),
    );
    prepareMenuGesture({actions: [], cancelTitle: 'Cancel'}, choice, document, source);
    const gestureId = bridge.invoke.mock.lastCall?.[1].sheet.gestureId;
    const preview = (id: number, lifted: boolean) =>
        window.dispatchEvent(
            new CustomEvent('native-glass:menu-preview', {detail: {gestureId: id, lifted}}),
        );
    preview(gestureId + 1, true);
    expect(source.style.visibility).toBe('visible');
    preview(gestureId, true);
    expect(source.style.visibility).toBe('hidden');
    preview(gestureId, false);
    expect(source.style.visibility).toBe('visible');
    expect(source.style.getPropertyPriority('visibility')).toBe('important');
    expect(choice).not.toHaveBeenCalled();
    finish(null);
    await microtasks();
    preview(gestureId, true);
    expect(source.style.visibility).toBe('visible');

    let fail!: (error: Error) => void;
    bridge.invoke.mockImplementationOnce(
        () =>
            new Promise((_, reject) => {
                fail = reject;
            }),
    );
    prepareMenuGesture({actions: [], cancelTitle: 'Cancel'}, choice, document, source);
    const nextId = bridge.invoke.mock.lastCall?.[1].sheet.gestureId;
    preview(nextId, true);
    expect(source.style.visibility).toBe('hidden');
    fail(new Error('Webview disposed'));
    await microtasks();
    expect(source.style.visibility).toBe('visible');
});

it('offers a link to the system share sheet, anchored to its control', async () => {
    bridge.invoke.mockResolvedValueOnce('shared').mockResolvedValueOnce('cancelled');
    await expect(
        share({
            url: 'https://kvitno.ru/i/3',
            title: 'Invoice 3',
            anchor: new DOMRect(10, 20, 30, 40),
        }),
    ).resolves.toBe('shared');
    expect(bridge.invoke).toHaveBeenLastCalledWith('plugin:native-glass|share', {
        share: expect.objectContaining({
            url: 'https://kvitno.ru/i/3',
            title: 'Invoice 3',
            anchor: {x: 10, y: 20, width: 30, height: 40},
            viewport: expect.objectContaining({width: window.innerWidth}),
        }),
    });
    await expect(share({url: 'https://kvitno.ru/i/3'})).resolves.toBe('cancelled');
    expect(bridge.invoke).toHaveBeenLastCalledWith('plugin:native-glass|share', {
        share: expect.objectContaining({title: null, anchor: null}),
    });
});

it('asks the system date picker for a day in the app locale, anchored to its field', async () => {
    bridge.invoke
        .mockResolvedValueOnce('2026-12-03')
        .mockResolvedValueOnce('cleared')
        .mockResolvedValueOnce('cancelled');
    await expect(
        pickDate({
            value: '2026-12-01',
            locale: 'ru',
            label: 'Срок',
            clearTitle: 'Очистить',
            anchor: new DOMRect(10, 20, 200, 40),
        }),
    ).resolves.toEqual({type: 'picked', value: '2026-12-03'});
    expect(bridge.invoke).toHaveBeenLastCalledWith('plugin:native-glass|pick_date', {
        date: expect.objectContaining({
            value: '2026-12-01',
            locale: 'ru',
            label: 'Срок',
            clearTitle: 'Очистить',
            anchor: {x: 10, y: 20, width: 200, height: 40},
            viewport: expect.objectContaining({width: window.innerWidth}),
        }),
    });
    await expect(pickDate({locale: 'en-GB'})).resolves.toEqual({type: 'cleared'});
    expect(bridge.invoke).toHaveBeenLastCalledWith('plugin:native-glass|pick_date', {
        date: expect.objectContaining({value: null, label: null, clearTitle: null, anchor: null}),
    });
    await expect(pickDate({locale: 'ru'})).resolves.toEqual({type: 'cancelled'});
});
it('mounts a composer field over its focused element, with its keyboard gap, and routes its events', async () => {
    bridge.invoke.mockResolvedValue({
        available: true,
        platform: 'ios',
        liquidGlass: true,
        textArea: true,
    });
    const composer = document.createElement('div');
    composer.dataset.nativeKeyboardGap = '8';
    const anchor = setup();
    document.body.append(composer);
    composer.append(anchor);
    anchor.focus();
    const heard = vi.fn(),
        onActiveChange = vi.fn();
    const textArea = {value: '', revision: 0, minHeight: 40, maxHeight: 150};
    controllers.push(
        mountNavigation(anchor, {
            id: 'composer',
            presentation: 'textArea',
            items: [{id: 'field', title: 'Message', symbol: '', textArea}],
            onAction: vi.fn(),
            onActiveChange,
            onTextChange: heard,
            onTextSelection: heard,
            onTextFocusChange: heard,
            onTextHeight: heard,
            onTextPaste: heard,
            onTextGhostPress: heard,
        }),
    );
    await vi.waitFor(() => expect(onActiveChange).toHaveBeenLastCalledWith(true));
    expect(setCalls().at(-1)?.[1].navigation).toMatchObject({
        presentation: 'textArea',
        keyboardGap: 8,
        items: [{textArea}],
    });
    const types = [
        'textFocusChange',
        'textChange',
        'textSelection',
        'textHeight',
        'textPaste',
        'textGhostPress',
    ];
    for (const type of types) emit({type, surfaceId: 'composer', itemId: 'field', focused: true});
    expect(heard.mock.calls.map(([event]) => event.type)).toEqual(types);
});
it('leaves the composer field to the page where the shell cannot draw it', async () => {
    const onActiveChange = vi.fn();
    controllers.push(
        mountNavigation(setup(), {
            id: 'composer',
            presentation: 'textArea',
            items: [{id: 'field', title: 'Message', symbol: ''}],
            onAction: vi.fn(),
            onActiveChange,
        }),
    );
    await nextFrame();
    await nextFrame();
    expect(setCalls()).toHaveLength(0);
    expect(onActiveChange).not.toHaveBeenCalledWith(true);
});
