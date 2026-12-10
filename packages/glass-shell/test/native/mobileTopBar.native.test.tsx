// Ported from DuckBug's AppMobileTopBar.native.test.tsx: the phone header and the filter strip as
// the native plugin receives them. The product fixtures (the Assistant's chat toolbar, a
// project's tabbed scope, the iPad-only filter rail) are replaced by the example app's screens.
import {act, render, screen, waitFor} from '@testing-library/react';
import {useRef, useState} from 'react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {
    NativeSemanticSurfaceContext,
    createNativeSemanticSurface,
    useNativeSemanticItem,
    useNativeSemanticSurface,
} from '@duckbugio/glass-ui/native';
import {resetData} from '../fixtures/billing/data';
import {renderApp} from '../render';
import {POSTER, native, stubPosterRaster} from './harness';

vi.mock('@duckbugio/glass-native/react', async (original) =>
    (await import('./harness')).mockNativeReact(original),
);
vi.mock('@duckbugio/glass-native', async (original) =>
    (await import('./harness')).mockNativeBridge(original),
);

beforeEach(() => {
    native.reset();
    vi.stubEnv('TAURI_ENV_PLATFORM', 'ios');
    stubPosterRaster(vi);
});
afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.localStorage.clear();
    resetData();
});

function Member({label, onActivate}: {label: string; onActivate: () => void}) {
    const anchor = useRef<HTMLButtonElement>(null);
    const {active, surfaceId} = useNativeSemanticItem(
        anchor,
        {
            id: label,
            items: [{id: 'action', title: label, symbol: '', disclosure: true}],
            onAction: onActivate,
        },
        true,
        true,
    );
    return (
        <button
            ref={anchor}
            data-group={surfaceId}
            inert={active || undefined}
            onClick={onActivate}
        >
            {label}
        </button>
    );
}

function Toolbar({
    activation,
    mixed = false,
    reverse = false,
}: {
    activation: () => void;
    mixed?: boolean;
    reverse?: boolean;
}) {
    const anchor = useRef<HTMLDivElement>(null);
    const [surface] = useState(() => createNativeSemanticSurface('filterRail'));
    useNativeSemanticSurface(anchor, surface, 'filters');
    return (
        <NativeSemanticSurfaceContext value={surface}>
            <div ref={anchor} data-native-semantic-surface="filterRail">
                {(reverse ? ['Status', 'Customer'] : ['Customer', 'Status']).map((label) => (
                    <Member key={label} label={label} onActivate={activation} />
                ))}
                {mixed && <input aria-label="Custom query" />}
            </div>
        </NativeSemanticSurfaceContext>
    );
}

const rail = () => native.last('filterRail');
const header = () => native.last('header', true)?.[0];

it('sends ordered semantic items and retains the real web actions until the native rail is ready', async () => {
    const activation = vi.fn();
    const {rerender} = render(<Toolbar activation={activation} />);
    await waitFor(() => expect(rail()?.[1]).toBe(true));
    expect(screen.getByText('Customer')).not.toHaveAttribute('inert');
    expect(rail()?.[0]).toMatchObject({
        presentation: 'filterRail',
        items: [
            {id: 'Customer', title: 'Customer'},
            {id: 'Status', title: 'Status'},
        ],
    });
    expect(rail()?.[0].items[0]).not.toHaveProperty('frame');
    native.ready = true;
    rerender(<Toolbar activation={activation} />);
    expect(screen.getByText('Customer')).toHaveAttribute('inert');
    rail()?.[0].onAction?.({surfaceId: 'filters', itemId: 'Status'});
    expect(activation).toHaveBeenCalledExactlyOnceWith({surfaceId: 'filters', itemId: 'action'});
});

it('keeps a mixed strip on the web while it contains an unsupported control', async () => {
    native.ready = true;
    render(<Toolbar activation={vi.fn()} mixed />);
    await waitFor(() => expect(rail()?.[0].items).toHaveLength(2));
    expect(rail()?.[1]).toBe(false);
    expect(screen.getByRole('textbox', {name: 'Custom query'})).toBeVisible();
    expect(screen.getByRole('button', {name: 'Status'})).not.toHaveAttribute('inert');
});

it('follows the committed order of existing keyed filters', async () => {
    native.ready = true;
    const activation = vi.fn();
    const {rerender} = render(<Toolbar activation={activation} />);
    await waitFor(() => expect(rail()?.[1]).toBe(true));
    expect(rail()?.[0].items.map(({id}) => id)).toEqual(['Customer', 'Status']);
    const customer = screen.getByText('Customer');
    rerender(<Toolbar activation={activation} reverse />);
    expect(screen.getByText('Customer')).toBe(customer);
    await waitFor(() =>
        expect(rail()?.[0].items.map(({id}) => id)).toEqual(['Status', 'Customer']),
    );
});

it('registers the page toolbar in the scoped header and routes native taps to the web actions', async () => {
    native.ready = true;
    const {router} = renderApp('/invoices', {phone: true});
    await waitFor(() =>
        expect(header()?.items.map(({title}) => title)).toEqual(
            expect.arrayContaining(['Invoice actions', 'Invoice settings', 'New invoice']),
        ),
    );
    const model = header();
    expect(model).toMatchObject({
        id: 'dg:root:dg-header-chrome',
        presentation: 'header',
        header: {title: 'Invoices', subtitle: '8 due'},
    });
    for (const title of ['Invoice actions', 'Invoice settings', 'New invoice'])
        expect(model?.items.find((item) => item.title === title)).toMatchObject({
            placement: 'trailing',
        });
    // The web control stays in the DOM as geometry, out of reach while its glass is drawn.
    const create = screen.getByRole('button', {name: 'New invoice', hidden: true});
    await waitFor(() => expect(create.closest('[inert]')).not.toBeNull());
    const item = model?.items.find(({title}) => title === 'New invoice');
    act(() => model?.onAction?.({surfaceId: model.id, itemId: item?.id ?? ''}));
    await waitFor(() => expect(router.state.location.search).toMatch(/^\?invoice=\d+$/));
});

it('passes the menu poster and the CSS control size to the native header', async () => {
    const computed = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
        const style = computed(element, pseudo);
        if (!element.matches('[data-native-semantic-surface="header"]')) return style;
        const property = style.getPropertyValue.bind(style);
        style.getPropertyValue = (name) => {
            if (name === '--dg-mobile-header-control-size') return '44px';
            if (name === '--dg-mobile-header-search-gap') return '10px';
            return property(name);
        };
        return style;
    });
    native.ready = true;
    renderApp('/invoices', {phone: true});
    await waitFor(() =>
        expect(header()?.items).toContainEqual(
            expect.objectContaining({
                id: 'menu',
                image: POSTER,
                imageTemplate: true,
                iconSize: 24,
            }),
        ),
    );
    expect(header()?.header).toMatchObject({controlSize: 44, searchLeadingInset: 54});
});

it('keeps the acknowledged header mounted when switching sibling sections', async () => {
    native.ready = true;
    const {router} = renderApp('/invoices', {phone: true});
    await waitFor(() => expect(header()?.items[0]?.id).toBe('menu'));
    const {id} = header() ?? {};
    native.calls.length = 0;
    await act(() => router.navigate('/settings'));
    await waitFor(() => expect(header()?.header?.title).toBe('Settings'));
    const updates = native.calls.filter(([model]) => model.presentation === 'header');
    expect(updates.every(([model, enabled]) => enabled && model.id === id)).toBe(true);
    expect(header()?.items[0]?.id).toBe('menu');
});

it('keeps the native header element across a filter change while the edge epoch follows history', async () => {
    native.ready = true;
    const {router, container} = renderApp('/invoices', {phone: true});
    const query = '[data-native-semantic-surface="header"]';
    await waitFor(() =>
        expect(container.querySelector(query)).toHaveAttribute(
            'data-native-semantic-header-active',
            'true',
        ),
    );
    const element = container.querySelector(query);
    const epoch = element?.getAttribute('data-native-edge-epoch');
    const {id} = header() ?? {};
    native.calls.length = 0;
    await act(() => router.navigate('/invoices?status=due'));
    expect(container.querySelector(query)).toBe(element);
    expect(element).toHaveAttribute('data-native-semantic-header-active', 'true');
    // A Back swipe pops one history entry, so its edge restarts with each entry.
    expect(element?.getAttribute('data-native-edge-epoch')).not.toBe(epoch);
    const updates = native.calls.filter(([model]) => model.presentation === 'header');
    expect(updates.every(([model, enabled]) => enabled && model.id === id)).toBe(true);
});

/** The live screen's header, not the one the parent draws under it for Back. */
const screenHeader = () =>
    native.calls.findLast(
        ([options, enabled, anchor]) =>
            options.presentation === 'header' &&
            enabled &&
            !anchor.current?.closest('.dg-route-back-screen'),
    )?.[0];

it('tells the native header which way its title travels: in from the trailing edge on a push, from the leading one on Back', async () => {
    // The contacts page is a lazy chunk: load it first, or a slow run sees its loading state.
    await import('../fixtures/billing/ContactsPage');
    native.ready = true;
    const {router} = renderApp('/account', {phone: true});
    await waitFor(() => expect(screenHeader()?.header?.title).toBeTruthy(), {timeout: 5000});
    const parent = screenHeader()?.header?.title;
    await act(() => router.navigate('/account/contacts'));
    await waitFor(() => expect(screenHeader()?.header?.title).not.toBe(parent), {timeout: 5000});
    expect(screenHeader()?.header?.motion).toBe('push');
    await act(() => router.navigate(-1));
    await waitFor(() => expect(screenHeader()?.header?.title).toBe(parent), {timeout: 5000});
    expect(screenHeader()?.header?.motion).toBe('pop');
});
