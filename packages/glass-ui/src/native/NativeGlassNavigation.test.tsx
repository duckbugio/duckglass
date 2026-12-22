import {icons} from '@duckbugio/glass-icons';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {
    TestRouter as MemoryRouter,
    openedOutside,
    useTestLocation as useLocation,
} from '../../test/navigation';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
    type InputEvent,
    type NavigationAction,
    type NavigationController,
    mountNavigation,
} from '@duckbugio/glass-native';
import {NativeGlassNavigation} from './NativeGlassNavigation';
import {NativeGlassAction} from './NativeGlassAction';
import {StrictMode, useContext, useRef, useState} from 'react';
import {SearchField} from '../page/SearchField';
import {FilterMenu} from '../filters/FilterMenu/FilterMenu';
import {Funnel} from '../lib/icons';
import {useNativeGlassControl} from './useNativeGlassControl';
import {dismissNativeOutsideOverlays, useOverlayLayer} from '../core/useOverlayLayer';
import {setLiquidGlass as liquidGlassChanged} from '../appearance/index';
import {DropdownMenu} from '../core/DropdownMenu';
import {OverlaySurface} from '../core/overlaySurface';
import {Button as AppButton} from '../core/Button';
import {Dialog} from '../core/overlays';
import {FilterSelect} from '../filters/FilterSelect';
import {
    NativeGlassHeaderSlotContext,
    NativeGlassScrollContent,
    NativeGlassScrollContext,
} from './NativeGlassScrollContent';
import {RailLayout} from '../page/index';
import {Filters} from '../filters/Filters/FilterBar';
import {FloatingTooltip} from '../components/FloatingTooltip';
import {Switch, TextInput} from '../core';

const bridge = vi.hoisted(() => ({
    invoke: vi.fn(),
    listener: vi.fn(),
    action: undefined as ((event: {payload: NavigationAction}) => void) | undefined,
    input: undefined as ((event: {payload: InputEvent}) => void) | undefined,
    hover: undefined as
        ((event: {payload: {surfaceId: string; entered: boolean}}) => void) | undefined,
}));
vi.mock('./nativeControlArtwork', () => ({
    readNativeControlArtwork: () => undefined,
    nativeSvgSource: () => '',
    rasterizeNativeControlPoster: async () => '',
}));
vi.mock('../core', async (original) => ({
    ...(await original<Record<string, unknown>>()),
    useToaster: () => ({add: vi.fn()}),
}));
vi.mock('@tauri-apps/api/core', () => ({isTauri: () => true, invoke: bridge.invoke}));
vi.mock('@tauri-apps/api/webview', () => ({getCurrentWebview: () => ({listen: bridge.listener})}));
vi.mock('../platform/isTauriShell', () => ({isTauriShell: () => true}));
const capabilities = {
    available: true,
    liquidGlass: true,
    engine: 'liquid-glass',
    platform: 'ios',
    phone: true,
};
const controllers: NavigationController[] = [];
const options = {
    id: 'demo',
    items: [{id: 'home', title: 'Home', symbol: 'house'}],
    onAction: vi.fn(),
};
const geometry = () => new DOMRect(20, 30, 300, 50);
const DisclosureControlFixture = ({
    open,
    owned,
    modal,
    close,
}: {
    open: boolean;
    owned: boolean;
    modal: boolean;
    close: (restore?: boolean) => void;
}) => {
    const buttonRef = useRef<HTMLButtonElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    useOverlayLayer({
        open,
        ref: popupRef,
        anchor: owned ? buttonRef.current : null,
        modal,
        onClose: close,
    });
    const native = useNativeGlassControl(buttonRef, {
        label: 'Panel',
        symbol: 'sidebar.right',
        onActivate: vi.fn(),
    });
    return (
        <>
            <button ref={buttonRef} {...native}>
                Panel
            </button>
            {open && (
                <div data-testid="popup" ref={popupRef}>
                    Options
                </div>
            )}
        </>
    );
};

beforeEach(() => {
    act(() => liquidGlassChanged(true));
    bridge.invoke.mockReset();
    bridge.listener.mockReset().mockImplementation(async (name, callback) => {
        if (name.endsWith('action')) bridge.action = callback;
        if (name.endsWith('input')) bridge.input = callback;
        if (name.endsWith('hover')) bridge.hover = callback;
        return vi.fn();
    });
    bridge.invoke.mockImplementation(async () => capabilities);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(geometry);
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            disconnect() {}
        },
    );
});
afterEach(async () => {
    for (const controller of controllers.splice(0)) await controller.dispose();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});
const Fixture = ({blocked = false}: {blocked?: boolean}) => {
    const location = useLocation();
    useOverlayLayer({open: blocked, modal: true, onClose: vi.fn()});
    return (
        <>
            <output aria-label="Route">{location.pathname}</output>
            <NativeGlassNavigation
                id="example"
                items={[{id: 'home', title: 'Home', href: '/home', symbol: 'house'}]}
                className="test-navigation"
                label="Navigation"
            >
                <a href="/home" data-native-glass-item="home">
                    Home
                </a>
            </NativeGlassNavigation>
        </>
    );
};

const PassiveTooltip = () => {
    const ref = useRef<HTMLDivElement>(null);
    useOverlayLayer({open: true, ref, onClose: vi.fn(), passive: true});
    return (
        <div ref={ref} data-testid="passive-tooltip">
            Help
        </div>
    );
};

describe('native navigation acknowledgement and ownership', () => {
    it('updates the native tab tint when the theme token changes', async () => {
        const {container} = render(
            <MemoryRouter>
                <Fixture />
            </MemoryRouter>,
        );
        const expectTint = (selectedTint: number) =>
            waitFor(() =>
                expect(bridge.invoke.mock.lastCall).toEqual([
                    'plugin:native-glass|set_navigation',
                    {navigation: expect.objectContaining({selectedTint})},
                ]),
            );
        container.style.setProperty('--dg-text-accent', '#6f32d2');
        await expectTint(0x6f32d2);
        container.style.setProperty('--dg-text-accent', '#bd86ff');
        await expectTint(0xbd86ff);
    });

    it('keeps native tabs available on routes outside the five main destinations', async () => {
        render(
            <MemoryRouter>
                <NativeGlassNavigation
                    id="outside-tab-route"
                    items={[{id: 'home', title: 'Home', href: '/home', symbol: 'house'}]}
                    selectedId="settings"
                    compact
                    className="test-navigation"
                    label="Navigation"
                >
                    <a href="/home" data-native-glass-item="home">
                        Home
                    </a>
                </NativeGlassNavigation>
            </MemoryRouter>,
        );
        await waitFor(() =>
            expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|set_navigation', {
                navigation: expect.objectContaining({
                    id: 'outside-tab-route',
                    compact: true,
                    selectedId: undefined,
                }),
            }),
        );
    });
    it.each(['distant', 'overlapping'])(
        'keeps native controls through %s tooltip positioning, but hides for a modal',
        async (placement) => {
            vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (
                this: HTMLElement,
            ) {
                if (this.getAttribute('role') === 'tooltip') {
                    if (placement === 'distant') return new DOMRect(20, 130, 100, 30);
                    return new DOMRect(
                        Number.parseFloat(this.style.left) || 0,
                        Number.parseFloat(this.style.top) || 0,
                        120,
                        40,
                    );
                }
                if (this.classList.contains('dg-floating-tooltip__trigger'))
                    return new DOMRect(20, 90, 100, 20);
                return geometry();
            });
            vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(120);
            vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(40);
            const close = vi.fn();
            const fixture = (modal: boolean) => (
                <>
                    <DisclosureControlFixture open={modal} owned={false} modal close={close} />
                    <FloatingTooltip content="Group actions" openDelay={0}>
                        <button>Group menu</button>
                    </FloatingTooltip>
                </>
            );
            const view = render(fixture(false));
            const control = screen.getByRole('button', {name: 'Panel', hidden: true});
            await waitFor(() =>
                expect(control).toHaveAttribute('data-native-glass-active', 'true'),
            );
            bridge.invoke.mockClear();
            fireEvent.pointerMove(screen.getByRole('button', {name: 'Group menu'}), {
                pointerType: 'mouse',
            });
            await screen.findByRole('tooltip');
            await new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
            );
            expect(control).toHaveAttribute('data-native-glass-active', 'true');
            expect(control).not.toHaveAttribute('data-native-glass-obscured');
            expect(
                bridge.invoke.mock.calls.filter(
                    ([name, args]) =>
                        name === 'plugin:native-glass|remove_navigation' ||
                        (name === 'plugin:native-glass|set_navigation' && !args.navigation.visible),
                ),
            ).toEqual([]);
            view.rerender(fixture(true));
            await waitFor(() => expect(control).not.toHaveAttribute('data-native-glass-active'));
            expect(control).toHaveAttribute('data-native-glass-obscured');
            view.rerender(fixture(false));
            await waitFor(() =>
                expect(control).toHaveAttribute('data-native-glass-active', 'true'),
            );
        },
    );

    it('keeps moving row menus in the DOM and resets their scroll scope at modal portals', async () => {
        const ScopeProbe = () => (
            <output
                aria-label="Scrolling scope"
                data-header-slot={useContext(NativeGlassHeaderSlotContext)}
            >
                {String(useContext(NativeGlassScrollContext))}
            </output>
        );
        const {rerender} = render(
            <NativeGlassScrollContent>
                <DropdownMenu
                    switcher={<button aria-label="Row actions">…</button>}
                    items={[{text: 'Copy row'}]}
                />
            </NativeGlassScrollContent>,
        );
        fireEvent.click(screen.getByRole('button', {name: 'Row actions'}));
        expect(screen.getByRole('menuitem', {name: 'Copy row'})).toBeVisible();
        expect(
            bridge.invoke.mock.calls.filter(([command]) => command.endsWith('set_navigation')),
        ).toHaveLength(0);
        rerender(
            <NativeGlassScrollContent>
                <NativeGlassHeaderSlotContext value="search">
                    <OverlaySurface open title="Details">
                        <ScopeProbe />
                    </OverlaySurface>
                </NativeGlassHeaderSlotContext>
            </NativeGlassScrollContent>,
        );
        expect(screen.getByLabelText('Scrolling scope')).toHaveTextContent('false');
        expect(screen.getByLabelText('Scrolling scope')).not.toHaveAttribute('data-header-slot');
    });

    it('gates the shared frame material by the personalization preference', async () => {
        const {container} = render(
            <RailLayout
                island={null}
                islandId="rail"
                open={false}
                isMobile={false}
                isCompactTablet={false}
                width={260}
                label="Rail"
                toggleIcon={() => null}
                onToggle={vi.fn()}
                onWidthChange={vi.fn()}
                onResizingChange={vi.fn()}
                toolbarOverlay
            >
                Content
            </RailLayout>,
        );
        const frame = container.querySelector('.dg-rail-layout');
        await waitFor(() => expect(frame).toHaveAttribute('data-glass-material', 'true'));
        act(() => liquidGlassChanged(false));
        await waitFor(() => expect(frame).not.toHaveAttribute('data-glass-material'));
    });

    it.each(['pending', 'failed'])('retains hover while native mounting is %s', async (state) => {
        let rejectMount = () => {};
        bridge.invoke.mockImplementation((command) => {
            if (!command.endsWith('set_navigation')) return Promise.resolve(capabilities);
            return state === 'pending'
                ? new Promise((_, reject) => {
                      rejectMount = () => reject(new Error('Cancelled pending mount'));
                  })
                : Promise.reject(new Error('Failed'));
        });
        render(
            <DropdownMenu
                openOnHover
                switcher={<button aria-label="Actions">…</button>}
                items={[{text: 'Copy'}]}
            />,
        );
        await waitFor(() =>
            expect(
                bridge.invoke.mock.calls.some(([command]) => command.endsWith('set_navigation')),
            ).toBe(true),
        );
        const trigger = screen.getByRole('button', {name: 'Actions'});
        fireEvent(
            document,
            Object.assign(new Event('pointermove', {bubbles: true}), {clientX: 0, clientY: 0}),
        );
        fireEvent(
            trigger,
            Object.assign(new Event('pointerover', {bubbles: true}), {
                clientX: 20,
                clientY: 20,
                pointerType: 'mouse',
            }),
        );
        expect(screen.getByRole('menuitem', {name: 'Copy'})).toBeInTheDocument();
        await act(async () => rejectMount());
    });

    it.each(['actions', 'filter'])(
        'does not resurrect the %s web menu after native handoff and preference disable',
        async (kind) => {
            let acknowledge = () => {};
            let ready = false;
            bridge.invoke.mockImplementation((command) => {
                if (!command.endsWith('set_navigation') || ready)
                    return Promise.resolve(capabilities);
                return new Promise((resolve) => {
                    acknowledge = () => {
                        ready = true;
                        resolve(capabilities);
                    };
                });
            });
            render(
                kind === 'actions' ? (
                    <DropdownMenu
                        renderSwitcher={(props) => (
                            <button {...props} aria-label="Actions">
                                …
                            </button>
                        )}
                        items={[{text: 'Choice'}]}
                    />
                ) : (
                    <FilterSelect
                        icon={icons.circleCheck}
                        placeholder="Actions"
                        options={[{value: 'one', content: 'Choice'}]}
                    />
                ),
            );
            const trigger = screen.getByRole('button', {name: 'Actions'});
            const anchor = trigger.closest('[data-native-glass-surface]');
            if (!anchor) throw new Error('Native anchor was not mounted');
            await waitFor(() =>
                expect(
                    bridge.invoke.mock.calls.some(([command]) =>
                        command.endsWith('set_navigation'),
                    ),
                ).toBe(true),
            );
            fireEvent.click(trigger);
            const role = kind === 'actions' ? 'menuitem' : 'radio';
            expect(screen.getByRole(role, {name: 'Choice'})).toBeInTheDocument();
            await act(async () => acknowledge());
            await waitFor(() => expect(anchor).toHaveAttribute('data-native-glass-active', 'true'));
            expect(screen.queryByRole(role, {name: 'Choice'})).not.toBeInTheDocument();
            act(() => liquidGlassChanged(false));
            await waitFor(() => expect(anchor).not.toHaveAttribute('data-native-glass-active'));
            expect(trigger).toHaveAttribute('aria-expanded', 'false');
            expect(screen.queryByRole(role, {name: 'Choice'})).not.toBeInTheDocument();
        },
    );

    it('mounts once after StrictMode replay and ignores actions after unmount', async () => {
        const activate = vi.fn();
        const Control = () => {
            const ref = useRef<HTMLButtonElement>(null);
            const native = useNativeGlassControl(ref, {
                label: 'Panel',
                symbol: 'sidebar.right',
                onActivate: activate,
            });
            return (
                <button ref={ref} {...native}>
                    Panel
                </button>
            );
        };
        const view = render(
            <StrictMode>
                <Control />
            </StrictMode>,
        );
        const button = screen.getByRole('button', {hidden: true});
        await waitFor(() => expect(button).toHaveAttribute('data-native-glass-active', 'true'));
        expect(bridge.listener).toHaveBeenCalledTimes(4);
        const action = {surfaceId: button.dataset.nativeGlassSurface ?? '', itemId: 'action'};
        act(() => bridge.action?.({payload: action}));
        expect(activate).toHaveBeenCalledOnce();
        view.unmount();
        await waitFor(() =>
            expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|remove_navigation', {
                id: action.surfaceId,
            }),
        );
        act(() => bridge.action?.({payload: action}));
        expect(activate).toHaveBeenCalledOnce();
    });

    it.each([
        [
            'filter',
            <FilterMenu
                label="CI"
                icon={Funnel}
                value={[]}
                options={[{value: 'passed', content: 'CI passed'}]}
                onChange={vi.fn()}
            />,
        ],
        ['overflow', <Filters overflow={<button>Choice</button>}>{null}</Filters>],
        [
            'actions',
            <DropdownMenu
                openOnHover
                switcher={<button aria-label="Actions">…</button>}
                items={[{text: 'Copy'}]}
            />,
        ],
    ])('keeps the native %s closed on hover', async (_kind, element) => {
        const {container} = render(element);
        await waitFor(() =>
            expect(container.querySelector('[data-native-glass-active="true"]')).not.toBeNull(),
        );
        const anchor = container.querySelector<HTMLElement>('[data-native-glass-active="true"]');
        const surfaceId = anchor?.dataset.nativeGlassSurface;
        if (!anchor || !surfaceId) throw new Error('Native disclosure did not mount');
        fireEvent.pointerEnter(anchor.parentElement ?? anchor, {pointerType: 'mouse'});
        act(() => bridge.hover?.({payload: {surfaceId, entered: true}}));
        act(() => bridge.hover?.({payload: {surfaceId, entered: false}}));
        expect(bridge.invoke).not.toHaveBeenCalledWith('plugin:native-glass|open_picker', {
            surfaceId,
            itemId: 'action',
        });
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
        expect(container.querySelector('details[open]')).not.toBeInTheDocument();
    });

    it('sends native tint for project and single choices and a badge for multiple choices', async () => {
        const choices = [{value: 'passed', content: 'Passed'}];
        render(
            <>
                <FilterMenu
                    label="Project"
                    triggerLabel="Mobile APP"
                    icon={Funnel}
                    selectionMode="single"
                    value={['passed']}
                    options={choices}
                    onChange={vi.fn()}
                />
                <FilterMenu
                    label="Result"
                    icon={Funnel}
                    selectionMode="single"
                    value={['passed']}
                    options={choices}
                    onChange={vi.fn()}
                />
                <FilterMenu
                    label="CI"
                    icon={Funnel}
                    value={['passed']}
                    options={choices}
                    onChange={vi.fn()}
                />
            </>,
        );
        const items = () =>
            bridge.invoke.mock.calls.flatMap(([, args]) => args?.navigation?.items ?? []);
        await waitFor(() => {
            expect(items()).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        title: 'Mobile APP',
                        selected: true,
                        badge: undefined,
                    }),
                    expect.objectContaining({title: 'Result', selected: true, badge: undefined}),
                    expect.objectContaining({title: 'CI', selected: true, badge: 1}),
                ]),
            );
        });
    });

    it('dispatches native action menu choices through the original callbacks', async () => {
        const copy = vi.fn();
        const resolve = vi.fn();
        render(
            <DropdownMenu
                switcher={<button aria-label="Actions">…</button>}
                items={[
                    {text: 'Copy', action: copy},
                    {type: 'separator'},
                    {text: 'Resolve', action: resolve},
                    {text: 'Ignore', disabled: true},
                ]}
            />,
        );
        const findModel = () =>
            bridge.invoke.mock.calls.find(
                ([, args]) => args?.navigation?.items?.[0]?.picker?.items?.length === 3,
            )?.[1].navigation;
        await waitFor(() => expect(findModel()).toBeDefined());
        const model = findModel();
        const picker = model.items[0].picker;
        expect(picker.dismissOnAction).toBe(true);
        expect(picker.searchable).toBe(false);
        expect(picker.items[1].separatorBefore).toBe(true);
        expect(picker.items[2].disabled).toBe(true);
        act(() =>
            bridge.input?.({
                payload: {
                    type: 'pickerChange',
                    surfaceId: model.id,
                    itemId: 'action',
                    optionId: picker.items[1].id,
                    selected: true,
                },
            }),
        );
        expect(resolve).toHaveBeenCalledOnce();
        expect(copy).not.toHaveBeenCalled();
    });

    it('keeps late native menu choices bound to the actions that were shown', async () => {
        const automate = vi.fn();
        const rename = vi.fn();
        const share = vi.fn();
        const unshare = vi.fn();
        const menu = (shared = false) => (
            <DropdownMenu
                switcher={<button aria-label="Actions">…</button>}
                items={[
                    ...(shared ? [] : [{id: 'automate', text: 'Automate', action: automate}]),
                    {id: 'rename', text: 'Rename', action: rename},
                    shared
                        ? {id: 'unshare', text: 'Unshare', action: unshare}
                        : {id: 'share', text: 'Share', action: share},
                ]}
            />
        );
        const {rerender} = render(menu());
        const findModel = (count: number) =>
            bridge.invoke.mock.calls.find(
                ([, args]) => args?.navigation?.items?.[0]?.picker?.items?.length === count,
            )?.[1].navigation;
        await waitFor(() => expect(findModel(3)).toBeDefined());
        const previous = findModel(3);
        const [oldAutomation, oldRename, oldShare] = previous.items[0].picker.items;
        rerender(menu(true));
        await waitFor(() => expect(findModel(2)).toBeDefined());
        for (const option of [oldRename, oldShare, oldAutomation]) {
            act(() =>
                bridge.input?.({
                    payload: {
                        type: 'pickerChange',
                        surfaceId: previous.id,
                        itemId: 'action',
                        optionId: option.id,
                        selected: true,
                    },
                }),
            );
        }
        expect(rename).toHaveBeenCalledOnce();
        expect(unshare).not.toHaveBeenCalled();
        expect(share).not.toHaveBeenCalled();
        expect(automate).not.toHaveBeenCalled();
    });

    it.each(['app', 'shared'])('gates %s modal material on the glass preference', async (kind) => {
        render(
            kind === 'app' ? (
                <Dialog open title="Material" size="m" onClose={vi.fn()}>
                    <Dialog.Header caption="Material" />
                    <Dialog.Body>Content</Dialog.Body>
                </Dialog>
            ) : (
                <OverlaySurface open title="Material">
                    Content
                </OverlaySurface>
            ),
        );
        const panel = await screen.findByRole('dialog', {name: 'Material'});
        const backdrop = panel.parentElement;
        await waitFor(() => expect(panel).toHaveAttribute('data-glass-material', 'true'));
        expect(backdrop).toHaveAttribute('data-glass-material', 'true');
        act(() => liquidGlassChanged(false));
        await waitFor(() => expect(panel).not.toHaveAttribute('data-glass-material'));
        expect(backdrop).not.toHaveAttribute('data-glass-material');
    });

    it('keeps search editing native and sends controlled values through the original handler', async () => {
        const update = vi.fn();
        const Search = () => {
            const [value, setValue] = useState('');
            return (
                <SearchField
                    aria-label="Find signals"
                    value={value}
                    onValueChange={(next) => {
                        setValue(next);
                        update(next);
                    }}
                />
            );
        };
        render(<Search />);
        const field = screen.getByRole('textbox', {hidden: true});
        await waitFor(() =>
            expect(field.parentElement).toHaveAttribute('data-native-glass-active', 'true'),
        );
        const surfaceId = field.parentElement?.dataset.nativeGlassSurface;
        if (!surfaceId) throw new Error('Expected native search surface');
        act(() =>
            bridge.input?.({
                payload: {type: 'searchFocusChange', surfaceId, itemId: 'search', focused: true},
            }),
        );
        act(() =>
            bridge.input?.({
                payload: {
                    type: 'searchChange',
                    surfaceId,
                    itemId: 'search',
                    value: 'latency',
                    revision: 1,
                },
            }),
        );
        expect(update).toHaveBeenLastCalledWith('latency');
        expect(field).toHaveValue('latency');
        expect(field.parentElement).toHaveAttribute('data-native-glass-active', 'true');
        expect(field.parentElement).toHaveClass('dg-search-field--active');
    });

    it("clears the page's query when native search is cancelled", async () => {
        const clear = vi.fn();
        const Search = () => {
            const [value, setValue] = useState('Ada');
            return (
                <SearchField
                    aria-label="Find invoices"
                    value={value}
                    onValueChange={setValue}
                    onClear={() => {
                        setValue('');
                        clear();
                    }}
                />
            );
        };
        render(<Search />);
        const field = screen.getByRole('textbox', {hidden: true});
        await waitFor(() =>
            expect(field.parentElement).toHaveAttribute('data-native-glass-active', 'true'),
        );
        const surfaceId = field.parentElement?.dataset.nativeGlassSurface;
        if (!surfaceId) throw new Error('Expected native search surface');
        const target = {surfaceId, itemId: 'search'};
        const send = (payload: InputEvent) => act(() => bridge.input?.({payload}));
        send({...target, type: 'searchFocusChange', focused: true});
        // The plugin's cancel: an empty query at a newer revision, then the field folds.
        send({...target, type: 'searchChange', value: '', revision: 1});
        send({...target, type: 'searchFocusChange', focused: false});
        expect(clear).toHaveBeenCalledOnce();
        expect(field).toHaveValue('');
        expect(field.parentElement).not.toHaveAttribute('data-search-value');
    });

    it('keeps custom text footers editable alongside native search when the picker is disabled', async () => {
        const update = vi.fn();
        const Toolbar = () => {
            const [environment, setEnvironment] = useState('');
            return (
                <>
                    <SearchField value="" onValueChange={vi.fn()} aria-label="Search servers" />
                    <FilterMenu
                        label="Environment"
                        icon={Funnel}
                        value={environment ? [environment] : []}
                        options={[]}
                        onChange={vi.fn()}
                        nativePicker={false}
                        footer={
                            <TextInput
                                value={environment}
                                aria-label="Filter environment"
                                onUpdate={(value) => {
                                    setEnvironment(value);
                                    update(value);
                                }}
                            />
                        }
                    />
                </>
            );
        };
        const {container} = render(<Toolbar />);
        await waitFor(() =>
            expect(container.querySelector('[data-native-glass-active="true"]')).not.toBeNull(),
        );
        const trigger = container.querySelector('summary');
        await waitFor(() => expect(trigger).toHaveAttribute('data-native-glass-active', 'true'));
        expect(container.querySelector('[data-native-picker-section]')).toBeNull();
        act(() =>
            bridge.action?.({
                payload: {
                    surfaceId: (trigger as HTMLElement).dataset.nativeGlassSurface ?? '',
                    itemId: 'action',
                },
            }),
        );
        const field = await screen.findByRole('textbox', {name: 'Filter environment'});
        fireEvent.change(field, {target: {value: 'arbitrary-production-region'}});
        expect(update).toHaveBeenLastCalledWith('arbitrary-production-region');
        expect(field).toHaveValue('arbitrary-production-region');
        fireEvent.change(field, {target: {value: ''}});
        expect(update).toHaveBeenLastCalledWith('');
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(container.querySelector('details')).not.toHaveAttribute('open');
        expect(trigger).toHaveAttribute('data-native-glass-active', 'true');
    });

    it('opens the grouped filters from their native trigger when toolbar space runs out', async () => {
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(160);
        vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(240);
        const {container} = render(
            <Filters>
                <FilterMenu
                    label="Source"
                    icon={Funnel}
                    value={[]}
                    options={[{value: 'production', content: 'Production'}]}
                    onChange={vi.fn()}
                />
            </Filters>,
        );
        const trigger = container.querySelector<HTMLElement>('.dg-filter-bar__overflow-trigger');
        await waitFor(() => expect(trigger).toHaveAttribute('data-native-glass-active', 'true'));
        const id = trigger?.dataset.nativeGlassSurface;
        if (!id) throw new Error('The grouped filter trigger did not mount');
        const model = bridge.invoke.mock.calls.find(([, args]) => args?.navigation?.id === id)?.[1]
            .navigation;
        expect(model.items[0].picker).toBeUndefined();
        act(() => bridge.action?.({payload: {surfaceId: id, itemId: 'action'}}));
        const panel = await screen.findByRole('dialog', {name: 'Filters'});
        expect(panel.querySelector('summary')).toHaveTextContent('Source');
    });

    it('native filter choices preserve footer toggles and lazy loading', async () => {
        const load = vi.fn();
        const update = vi.fn();
        const PeopleFilter = () => {
            const [selected, setSelected] = useState(false);
            return (
                <FilterMenu
                    label="People"
                    icon={Funnel}
                    value={[]}
                    options={[]}
                    onChange={vi.fn()}
                    onOpen={load}
                    footer={
                        <Switch
                            role="switch"
                            checked={selected}
                            onUpdate={(next) => {
                                setSelected(next);
                                update(next);
                            }}
                        >
                            Assigned to me
                        </Switch>
                    }
                />
            );
        };
        render(<PeopleFilter />);
        await waitFor(() =>
            expect(
                bridge.invoke.mock.calls.some(
                    ([, args]) => args?.navigation?.items?.[0]?.picker?.items?.length === 1,
                ),
            ).toBe(true),
        );
        const model = bridge.invoke.mock.calls.find(
            ([, args]) => args?.navigation?.items?.[0]?.picker?.items?.length === 1,
        )?.[1].navigation;
        const option = model.items[0].picker.items[0];
        expect(option.title).toBe('Assigned to me');
        expect(option.selectionMode).toBe('toggle');
        act(() =>
            bridge.input?.({
                payload: {
                    type: 'pickerOpenChange',
                    surfaceId: model.id,
                    itemId: 'action',
                    open: true,
                },
            }),
        );
        expect(load).toHaveBeenCalledOnce();
        act(() =>
            bridge.input?.({
                payload: {
                    type: 'pickerChange',
                    surfaceId: model.id,
                    itemId: 'action',
                    optionId: option.id,
                    selected: true,
                },
            }),
        );
        expect(update).toHaveBeenCalledWith(true);
        await waitFor(() =>
            expect(
                bridge.invoke.mock.calls.some(
                    ([, args]) => args?.navigation?.items?.[0]?.picker?.items?.[0]?.selected,
                ),
            ).toBe(true),
        );
    });

    it.each(['anchor', 'ancestor'])(
        'retains native controls through translated %s motion and suspends scaling',
        async (target) => {
            const parent = document.createElement('section');
            const anchor = document.createElement('nav');
            anchor.innerHTML = '<a data-native-glass-item="home">Home</a>';
            parent.append(anchor);
            document.body.append(parent);
            const moving = target === 'anchor' ? anchor : parent;
            let transform = 'matrix(1, 0, 0, 1, 20, 0)';
            const computeStyle = window.getComputedStyle.bind(window);
            vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
                const style = computeStyle(element);
                if (element === moving)
                    Object.defineProperty(style, 'transform', {value: transform});
                return style;
            });
            vi.stubGlobal(
                'DOMMatrixReadOnly',
                class {
                    is2D = true;
                    a: number;
                    b = 0;
                    c = 0;
                    d: number;
                    e: number;
                    f = 0;
                    constructor(value: string) {
                        this.a = this.d = value.includes('0.9') ? 0.9 : 1;
                        this.e = value.includes('20') ? 20 : 0;
                    }
                },
            );
            const onActiveChange = vi.fn();
            const controller = mountNavigation(anchor, {...options, onActiveChange});
            controllers.push(controller);
            await waitFor(() => expect(bridge.listener).toHaveBeenCalledTimes(4));
            await act(async () => {});
            await waitFor(() => expect(onActiveChange).toHaveBeenLastCalledWith(true));
            expect(
                bridge.invoke.mock.calls.findLast(([command]) =>
                    command.endsWith('set_navigation'),
                )?.[1].navigation.translation,
            ).toEqual({x: 20, y: 0});
            transform = 'matrix(1, 0, 0, 1, 0, 0)';
            moving.dispatchEvent(new Event('transitioncancel', {bubbles: true}));
            await waitFor(() => expect(onActiveChange).toHaveBeenLastCalledWith(true));
            transform = 'matrix(0.9, 0, 0, 0.9, 0, 0)';
            moving.dispatchEvent(new Event('animationstart', {bubbles: true}));
            await waitFor(() => expect(onActiveChange).toHaveBeenLastCalledWith(false));
            expect(
                bridge.invoke.mock.calls.findLast(([command]) =>
                    command.endsWith('set_navigation'),
                )?.[1].navigation,
            ).toMatchObject({visible: false, translation: {x: 0, y: 0}});
            transform = 'none';
            moving.dispatchEvent(new Event('animationend', {bubbles: true}));
            await waitFor(() => expect(onActiveChange).toHaveBeenLastCalledWith(true));
            await controller.dispose();
            parent.remove();
        },
    );

    it('keeps native navigation under a passive tooltip unless their rectangles overlap', async () => {
        let top = 100;
        vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (
            this: HTMLElement,
        ) {
            return this.dataset.testid === 'passive-tooltip'
                ? new DOMRect(20, top, 100, 20)
                : geometry();
        });
        render(
            <MemoryRouter>
                <Fixture />
                <PassiveTooltip />
            </MemoryRouter>,
        );
        const nav = screen.getByRole('navigation', {hidden: true});
        await waitFor(() => expect(nav).toHaveAttribute('inert'));
        const tooltip = screen.getByTestId('passive-tooltip');
        top = 40;
        act(() => {
            tooltip.style.top = '40px';
        });
        await waitFor(() => expect(nav).not.toHaveAttribute('inert'));
        top = 100;
        act(() => {
            tooltip.style.top = '100px';
        });
        await waitFor(() => expect(nav).toHaveAttribute('inert'));
    });

    it('preserves the actual HTML font size and weight in the native payload', async () => {
        render(
            <NativeGlassAction label="Font" symbol="tag" onActivate={vi.fn()}>
                <button
                    data-native-glass-item="action"
                    style={{fontSize: 14, fontWeight: 500, textAlign: 'left'}}
                >
                    Font
                </button>
            </NativeGlassAction>,
        );
        await waitFor(() =>
            expect(screen.getByRole('button', {hidden: true}).parentElement).toHaveAttribute(
                'inert',
            ),
        );
        const payload = bridge.invoke.mock.calls.find(([command]) =>
            command.endsWith('set_navigation'),
        )?.[1].navigation;
        expect(payload.items[0]).toMatchObject({
            fontSize: 14,
            fontWeight: 500,
            titleAlignment: 'leading',
        });
    });

    it('removes native controls when disabled and restores them when enabled again', async () => {
        render(
            <MemoryRouter>
                <Fixture />
            </MemoryRouter>,
        );
        const nav = screen.getByRole('navigation', {name: 'Navigation', hidden: true});
        await waitFor(() => expect(nav).toHaveAttribute('data-native-glass-active', 'true'));
        act(() => liquidGlassChanged(false));
        await waitFor(() => expect(nav).not.toHaveAttribute('data-native-glass-active'));
        await waitFor(() =>
            expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|remove_navigation', {
                id: 'example',
            }),
        );
        act(() => liquidGlassChanged(true));
        await waitFor(() => expect(nav).toHaveAttribute('data-native-glass-active', 'true'));
    });

    it('retains native toolbar owners and blocks only modal or overlapping web menus', async () => {
        let popupTop = 100;
        vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (
            this: HTMLElement,
        ) {
            return this.dataset.testid === 'popup'
                ? new DOMRect(20, popupTop, 300, 50)
                : geometry();
        });
        const close = vi.fn();
        const view = render(
            <DisclosureControlFixture open={false} owned modal={false} close={close} />,
        );
        const button = screen.getByRole('button', {hidden: true});
        await waitFor(() => expect(button).toHaveAttribute('data-native-glass-active', 'true'));
        view.rerender(<DisclosureControlFixture open owned modal={false} close={close} />);
        await waitFor(() => expect(button).toHaveAttribute('data-native-glass-active', 'true'));
        view.rerender(<DisclosureControlFixture open owned={false} modal={false} close={close} />);
        const popup = screen.getByTestId('popup');
        popupTop = 30;
        act(() => {
            popup.style.top = '30px';
        });
        await waitFor(() => expect(button).not.toHaveAttribute('data-native-glass-active'));
        popupTop = 100;
        act(() => {
            popup.style.top = '100px';
        });
        await waitFor(() => expect(button).toHaveAttribute('data-native-glass-active', 'true'));
        act(() => dismissNativeOutsideOverlays(button));
        expect(close).toHaveBeenCalledWith(false);
        view.rerender(<DisclosureControlFixture open owned modal close={close} />);
        await waitFor(() => expect(button).not.toHaveAttribute('data-native-glass-active'));
    });
    it('uses the actual control as its frame and preserves a focused HTML fallback', async () => {
        const activate = vi.fn();
        const Control = () => {
            const ref = useRef<HTMLButtonElement>(null);
            const native = useNativeGlassControl(ref, {
                label: 'Panel',
                symbol: 'sidebar.right',
                onActivate: activate,
            });
            return (
                <button ref={ref} {...native}>
                    Panel
                </button>
            );
        };
        render(<Control />);
        const button = screen.getByRole('button', {hidden: true});
        await waitFor(() => expect(button).toHaveAttribute('data-native-glass-active', 'true'));
        const navigation = bridge.invoke.mock.calls.find(([command]) =>
            command.endsWith('set_navigation'),
        )?.[1].navigation;
        expect(navigation.items[0].frame).toEqual({x: 0, y: 0, width: 300, height: 50});
        expect(button.parentElement?.classList.contains('dg-native-glass-action')).toBe(false);
        act(() => bridge.action?.({payload: {surfaceId: navigation.id, itemId: 'action'}}));
        expect(activate).toHaveBeenCalledOnce();
        act(() => button.focus());
        await waitFor(() => expect(button).not.toHaveAttribute('inert'));
        expect(button).toHaveFocus();
    });
    it('uses native tab navigation on iPad', async () => {
        bridge.invoke.mockResolvedValue({...capabilities, platform: 'ios', phone: false});
        render(
            <MemoryRouter>
                <Fixture />
            </MemoryRouter>,
        );
        await waitFor(() =>
            expect(screen.getByRole('navigation', {hidden: true})).toHaveAttribute('inert'),
        );
    });
    it('keeps desktop navigation as HTML', async () => {
        bridge.invoke.mockResolvedValue({...capabilities, platform: 'macos', phone: false});
        render(
            <MemoryRouter>
                <Fixture />
            </MemoryRouter>,
        );
        await waitFor(() =>
            expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|capabilities'),
        );
        expect(screen.getByRole('navigation')).not.toHaveAttribute('inert');
        expect(bridge.listener).not.toHaveBeenCalled();
        expect(
            bridge.invoke.mock.calls.some(([command]) => command.endsWith('set_navigation')),
        ).toBe(false);
    });
    it('uses the acknowledged native bottom inset and retains it while a web overlay covers the bar', async () => {
        bridge.invoke.mockResolvedValue({...capabilities, bottomInset: 93});
        const view = render(
            <MemoryRouter>
                <section data-native-glass-layout-root>
                    <Fixture />
                </section>
            </MemoryRouter>,
        );
        await waitFor(() =>
            expect(document.querySelector('[data-native-glass-layout-root]')).toHaveAttribute(
                'data-native-tab-bar',
                'true',
            ),
        );
        const root = document.querySelector<HTMLElement>('[data-native-glass-layout-root]');
        if (!root) throw new Error('Expected native layout root');
        expect(root.style.getPropertyValue('--dg-native-bottom-inset')).toBe('93px');
        view.rerender(
            <MemoryRouter>
                <section data-native-glass-layout-root>
                    <Fixture blocked />
                </section>
            </MemoryRouter>,
        );
        await waitFor(() =>
            expect(screen.getByRole('navigation', {hidden: true})).not.toHaveAttribute('inert'),
        );
        expect(root.style.getPropertyValue('--dg-native-bottom-inset')).toBe('93px');
    });
    it('uses the original action callback and ignores native activation after disabling the action', async () => {
        const activate = vi.fn();
        const view = render(
            <NativeGlassAction label="Panel" symbol="sidebar.right" onActivate={activate} selected>
                <button data-native-glass-item="action">Panel</button>
            </NativeGlassAction>,
        );
        await waitFor(() =>
            expect(screen.getByRole('button', {hidden: true}).parentElement).toHaveAttribute(
                'inert',
            ),
        );
        const payload = bridge.invoke.mock.calls.find(([command]) =>
            command.endsWith('set_navigation'),
        )?.[1].navigation;
        expect(payload.presentation).toBe('buttons');
        expect(payload.items[0].selected).toBe(true);
        act(() => bridge.action?.({payload: {surfaceId: payload.id, itemId: 'action'}}));
        expect(activate).toHaveBeenCalledOnce();
        view.rerender(
            <NativeGlassAction label="Panel" symbol="sidebar.right" onActivate={activate} disabled>
                <button data-native-glass-item="action" disabled>
                    Panel
                </button>
            </NativeGlassAction>,
        );
        act(() => bridge.action?.({payload: {surfaceId: payload.id, itemId: 'action'}}));
        expect(activate).toHaveBeenCalledOnce();
    });

    it('retains native background presentation only while a modal covers an acknowledged control', async () => {
        const close = vi.fn();
        const view = render(
            <DisclosureControlFixture open={false} owned={false} modal close={close} />,
        );
        const button = screen.getByRole('button', {name: 'Panel', hidden: true});
        await waitFor(() => expect(button).toHaveAttribute('data-native-glass-active', 'true'));
        expect(button).not.toHaveAttribute('data-native-glass-obscured');
        view.rerender(<DisclosureControlFixture open owned={false} modal close={close} />);
        await waitFor(() => expect(button).toHaveAttribute('data-native-glass-obscured'));
        await waitFor(() => expect(button).not.toHaveAttribute('data-native-glass-active'));
        view.rerender(<DisclosureControlFixture open={false} owned={false} modal close={close} />);
        await waitFor(() => expect(button).toHaveAttribute('data-native-glass-active', 'true'));
        expect(button).not.toHaveAttribute('data-native-glass-obscured');
        act(() => liquidGlassChanged(false));
        view.rerender(<DisclosureControlFixture open owned={false} modal close={close} />);
        expect(button).not.toHaveAttribute('data-native-glass-obscured');
    });
    it('keeps fallback usable until native creation succeeds and restores it under a web overlay', async () => {
        let acknowledge: (() => void) | undefined;
        bridge.invoke.mockImplementation((command: string) =>
            command.endsWith('set_navigation')
                ? new Promise((resolve) => {
                      acknowledge = () => resolve(capabilities);
                  })
                : Promise.resolve(capabilities),
        );
        const view = render(
            <MemoryRouter>
                <Fixture />
            </MemoryRouter>,
        );
        await waitFor(() => expect(acknowledge).toBeDefined());
        expect(screen.getByRole('navigation', {hidden: true})).not.toHaveAttribute('inert');
        await act(async () => acknowledge?.());
        await waitFor(() =>
            expect(screen.getByRole('navigation', {hidden: true})).toHaveAttribute('inert'),
        );
        bridge.invoke.mockImplementation(async () => capabilities);
        view.rerender(
            <MemoryRouter>
                <Fixture blocked />
            </MemoryRouter>,
        );
        await waitFor(() =>
            expect(screen.getByRole('navigation', {hidden: true})).not.toHaveAttribute('inert'),
        );
        act(() => bridge.action?.({payload: {surfaceId: 'example', itemId: 'home'}}));
        expect(screen.getByLabelText('Route')).toHaveTextContent('/');
    });
    it('preserves browser opening for modified native navigation clicks', async () => {
        render(
            <MemoryRouter>
                <Fixture />
            </MemoryRouter>,
        );
        await waitFor(() =>
            expect(screen.getByRole('navigation', {hidden: true})).toHaveAttribute('inert'),
        );
        act(() =>
            bridge.action?.({
                payload: {
                    surfaceId: 'example',
                    itemId: 'home',
                    modifiers: {meta: true, control: false, shift: false, alt: false},
                },
            }),
        );
        expect(openedOutside).toHaveBeenCalledWith('/home');
        expect(screen.getByLabelText('Route')).toHaveTextContent('/');
    });
    it('routes a native action through the real host router and ignores another surface', async () => {
        render(
            <MemoryRouter>
                <Fixture />
            </MemoryRouter>,
        );
        await waitFor(() =>
            expect(screen.getByRole('navigation', {hidden: true})).toHaveAttribute('inert'),
        );
        act(() => bridge.action?.({payload: {surfaceId: 'other', itemId: 'home'}}));
        expect(screen.getByLabelText('Route')).toHaveTextContent('/');
        act(() => bridge.action?.({payload: {surfaceId: 'example', itemId: 'home'}}));
        expect(screen.getByLabelText('Route')).toHaveTextContent('/home');
    });
    it('reserves the header title before native paint and releases it when mounting fails', async () => {
        let rejectMount: ((error: Error) => void) | undefined;
        bridge.invoke.mockImplementation((command: string) => {
            if (command.endsWith('set_navigation')) {
                return new Promise((_resolve, reject) => {
                    rejectMount = reject;
                });
            }
            return Promise.resolve({...capabilities, header: true});
        });
        const anchor = document.createElement('div');
        document.body.append(anchor);
        controllers.push(mountNavigation(anchor, {...options, presentation: 'header'}));

        await waitFor(() => expect(rejectMount).toBeDefined());
        expect(anchor).toHaveAttribute('data-native-header-paint');
        rejectMount?.(new Error('Native view detached'));
        await waitFor(() => expect(anchor).not.toHaveAttribute('data-native-header-paint'));
        anchor.remove();
    });
    it('keeps painting the outgoing header until the back preview can adopt it', async () => {
        bridge.invoke.mockResolvedValue({...capabilities, header: true, moves: true});
        const first = document.createElement('div');
        const clip = document.createElement('section');
        const next = document.createElement('div');
        clip.setAttribute('data-native-clip', '');
        clip.setAttribute('data-back-underlay', '');
        next.dataset.nativeHeaderSlot = options.id;
        clip.append(next);
        document.body.append(first, clip);
        clip.getBoundingClientRect = () => new DOMRect(0, 0, 120, 700);
        next.getBoundingClientRect = () => new DOMRect(-60, 30, 300, 50);
        const onActiveChange = vi.fn();
        const header = {...options, presentation: 'header' as const, onActiveChange};
        const outgoing = mountNavigation(first, header);
        controllers.push(outgoing);
        await waitFor(() => expect(onActiveChange).toHaveBeenLastCalledWith(true));

        const disposal = outgoing.dispose();
        await waitFor(() =>
            expect(bridge.invoke).toHaveBeenCalledWith(
                'plugin:native-glass|move_navigation',
                expect.objectContaining({
                    movement: expect.objectContaining({
                        frame: {x: -60, y: 30, width: 300, height: 50},
                        clip: {x: 0, y: 0, width: 120, height: 700},
                    }),
                }),
            ),
        );
        expect(next).toHaveAttribute('data-native-header-paint');

        controllers.push(mountNavigation(next, header));
        await disposal;
        expect(bridge.invoke).not.toHaveBeenCalledWith('plugin:native-glass|remove_navigation', {
            id: options.id,
        });
        await waitFor(() =>
            expect(bridge.invoke).toHaveBeenCalledWith(
                'plugin:native-glass|set_navigation',
                expect.objectContaining({
                    navigation: expect.objectContaining({
                        interactive: false,
                        frame: {x: -60, y: 30, width: 300, height: 50},
                        clip: {x: 0, y: 0, width: 120, height: 700},
                    }),
                }),
            ),
        );
        first.remove();
        clip.remove();
    });
    it('hands a control over in one frame and takes it away with the page that owned it', async () => {
        bridge.invoke.mockResolvedValue({...capabilities, moves: true});
        const anchor = document.createElement('div');
        anchor.dataset.nativeGlassItem = options.items[0].id;
        anchor.getBoundingClientRect = () => new DOMRect(10, 20, 44, 44);
        document.body.append(anchor);
        const onActiveChange = vi.fn();
        const button = {...options, presentation: 'buttons' as const, onActiveChange};
        const controller = mountNavigation(anchor, button);
        await waitFor(() => expect(onActiveChange).toHaveBeenLastCalledWith(true));
        expect(anchor).toHaveAttribute('data-native-control-paint');

        anchor.remove();
        await controller.dispose();
        const sent = bridge.invoke.mock.calls.map(([command]) => String(command).split('|')[1]);
        const removed = sent.lastIndexOf('remove_navigation');
        const hidden = sent.lastIndexOf('move_navigation');
        expect(hidden).toBeGreaterThan(-1);
        expect(hidden).toBeLessThan(removed);
        expect(bridge.invoke.mock.calls[hidden]?.[1]).toMatchObject({
            movement: {clip: {x: 0, y: 0, width: 0, height: 0}},
        });
        expect(anchor).not.toHaveAttribute('data-native-control-paint');
    });

    it('removes the old native surface when bridge reconfiguration fails', async () => {
        const anchor = document.createElement('nav');
        anchor.innerHTML = '<a data-native-glass-item="home">Home</a>';
        document.body.append(anchor);
        const controller = mountNavigation(anchor, options);
        controllers.push(controller);
        await waitFor(() =>
            expect(bridge.invoke).toHaveBeenCalledWith(
                'plugin:native-glass|set_navigation',
                expect.anything(),
            ),
        );
        bridge.invoke.mockImplementation(async (command: string) => {
            if (command.endsWith('set_navigation')) throw new Error('Native view detached');
            return capabilities;
        });
        controller.update({...options, compact: true});
        await waitFor(() =>
            expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|remove_navigation', {
                id: 'demo',
            }),
        );
        anchor.remove();
    });
    it('does not let a disposed earlier lifecycle remove the replacement surface', async () => {
        const anchor = document.createElement('nav');
        anchor.innerHTML = '<a data-native-glass-item="home">Home</a>';
        document.body.append(anchor);
        const first = mountNavigation(anchor, options);
        const second = mountNavigation(anchor, options);
        controllers.push(second);
        await first.dispose();
        await waitFor(() =>
            expect(bridge.invoke).toHaveBeenCalledWith(
                'plugin:native-glass|set_navigation',
                expect.anything(),
            ),
        );
        expect(
            bridge.invoke.mock.calls.filter(([command]) =>
                String(command).endsWith('remove_navigation'),
            ),
        ).toHaveLength(0);
        await second.dispose();
        expect(bridge.invoke).toHaveBeenCalledWith('plugin:native-glass|remove_navigation', {
            id: 'demo',
        });
        anchor.remove();
    });
    it('routes canonical native toolbar buttons through their original DOM action', async () => {
        const activate = vi.fn();
        const {rerender} = render(
            <AppButton native icon="plus" tone="primary" onClick={activate}>
                Create project
            </AppButton>,
        );
        const button = screen.getByRole('button', {name: 'Create project'});
        await waitFor(() => expect(button).toHaveAttribute('data-native-glass-active', 'true'));
        act(() =>
            bridge.action?.({
                payload: {surfaceId: button.dataset.nativeGlassSurface ?? '', itemId: 'action'},
            }),
        );
        expect(activate).toHaveBeenCalledOnce();
        rerender(
            <AppButton native icon="plus" tone="primary" disabled onClick={activate}>
                Create project
            </AppButton>,
        );
        act(() =>
            bridge.action?.({
                payload: {surfaceId: button.dataset.nativeGlassSurface ?? '', itemId: 'action'},
            }),
        );
        expect(activate).toHaveBeenCalledOnce();
    });
});
