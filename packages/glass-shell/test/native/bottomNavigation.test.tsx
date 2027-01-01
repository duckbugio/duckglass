// Ported from DuckBug's AppMobileBottomNavigation.test.tsx: a tap on the selected tab scrolls
// its root to the top, from the web dock and from the native tab bar alike.
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {scrollMobilePageToTop} from '../../src/chrome/scrollToTop';
import {manifest as billing} from '../fixtures/billing/app';
import {resetData} from '../fixtures/billing/data';
import {renderApp} from '../render';
import {native} from './harness';

vi.mock('@duckbugio/glass-native/react', async (original) =>
    (await import('./harness')).mockNativeReact(original),
);
vi.mock('@duckbugio/glass-native', async (original) =>
    (await import('./harness')).mockNativeBridge(original),
);
vi.mock('../../src/chrome/scrollToTop', () => ({scrollMobilePageToTop: vi.fn()}));

beforeEach(() => {
    native.reset();
    vi.stubEnv('TAURI_ENV_PLATFORM', 'ios');
});
afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    window.localStorage.clear();
    resetData();
});

const dock = () => document.querySelector<HTMLElement>('.dg-bottom-navigation');
const tab = (name: string) =>
    within(dock() ?? document.body).getByRole('link', {name, hidden: true});

async function openPhone(path: string) {
    const app = renderApp(path, {phone: true});
    await waitFor(() => expect(dock()).not.toBeNull());
    return app;
}

it('scrolls on a single tap of the selected tab, including after a long pause', async () => {
    const {router} = await openPhone('/invoices');
    fireEvent.click(tab('Invoices'));
    expect(scrollMobilePageToTop).toHaveBeenCalledTimes(1);
    const clock = vi.spyOn(performance, 'now').mockReturnValue(60_000);
    fireEvent.click(tab('Invoices'));
    expect(scrollMobilePageToTop).toHaveBeenCalledTimes(2);
    expect(router.state.location.pathname).toBe('/invoices');
    clock.mockRestore();
});

it('scrolls on the first native reselect event too', async () => {
    await openPhone('/invoices');
    const options = native.last('tabBar')?.[0];
    expect(options?.items.map(({id}) => id)).toEqual(['invoices', 'settings', 'account']);
    act(() => options?.onAction?.({surfaceId: options.id, itemId: 'invoices'}));
    expect(scrollMobilePageToTop).toHaveBeenCalledTimes(1);
});

it('navigates from another tab or a nested screen before allowing scroll to top', async () => {
    const {router} = await openPhone('/settings/profile');
    fireEvent.click(tab('Settings'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
    expect(scrollMobilePageToTop).not.toHaveBeenCalled();
    fireEvent.click(tab('Invoices'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/invoices'));
    expect(scrollMobilePageToTop).not.toHaveBeenCalled();
    // The dock re-tap scrolls only once the dock itself shows the tab it pops to.
    await waitFor(() => expect(tab('Invoices')).toHaveAttribute('aria-current', 'page'));
    fireEvent.click(tab('Invoices'));
    expect(scrollMobilePageToTop).toHaveBeenCalledTimes(1);
});

it('routes a modified native tap to navigation instead of the reselect scroll', async () => {
    const {router} = await openPhone('/settings');
    const options = native.last('tabBar')?.[0];
    act(() =>
        options?.onAction?.({
            surfaceId: options.id,
            itemId: 'invoices',
            modifiers: {meta: false, control: false, shift: false, alt: false},
        }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/invoices'));
    expect(scrollMobilePageToTop).not.toHaveBeenCalled();
});

const fixed = {...billing, dock: ['invoices' as const]};
const lit = () => dock()?.querySelector('[aria-current="page"]')?.textContent;
const back = () => {
    const header = document.querySelector<HTMLElement>('.dg-mobile-header') ?? document.body;
    fireEvent.click(within(header).getByRole('link', {name: 'Back', hidden: true}));
};

async function openFixed(path: string) {
    const app = renderApp(path, {phone: true, manifest: fixed});
    await waitFor(() => expect(dock()).not.toBeNull());
    return app.router;
}

it('keeps a fixed dock on every screen and lists the other sections on the Menu page', async () => {
    const router = await openFixed('/invoices');
    expect(native.last('tabBar')?.[0].items.map(({title}) => title)).toEqual(['Invoices', 'Menu']);
    expect(screen.queryByRole('button', {name: 'Open navigation menu', hidden: true})).toBeNull();
    fireEvent.click(tab('Menu'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/more'));
    expect(lit()).toBe('Menu');
    fireEvent.click(await screen.findByRole('link', {name: 'Settings', hidden: true}));
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
    // The section lies over the page, in its tab: Back is a step back to it.
    expect(lit()).toBe('Menu');
    back();
    await waitFor(() => expect(router.state.location.pathname).toBe('/more'));
    expect(router.state.historyAction).toBe('POP');
});

it("lets the app stand its own rows around a group's sections", async () => {
    const moreRows = ({group, children}: {group: string; children: ReactNode}) => (
        <>
            <p>{`before ${group}`}</p>
            {children}
        </>
    );
    renderApp('/more', {phone: true, manifest: {...fixed, moreRows}});
    const settings = await screen.findByRole('link', {name: 'Settings', hidden: true});
    const row = await screen.findByText(`before ${billing.groups[0].id}`);
    expect(settings.compareDocumentPosition(row)).toBe(Node.DOCUMENT_POSITION_PRECEDING);
});

it('leads Back from a cold section to the Menu page', async () => {
    const router = await openFixed('/settings');
    expect(lit()).toBe('Menu');
    back();
    await waitFor(() => expect(router.state.location.pathname).toBe('/more'));
});

it('keeps the tab a section was opened from, and Back to it', async () => {
    const router = await openFixed('/invoices');
    await act(() => router.navigate('/settings'));
    expect(lit()).toMatch(/^Invoices/);
    back();
    await waitFor(() => expect(router.state.location.pathname).toBe('/invoices'));
});

it('returns a tab to its screen, and a second tap to its first one', async () => {
    const router = await openFixed('/more');
    await act(() => router.navigate('/settings'));
    fireEvent.click(tab('Invoices'));
    await waitFor(() => expect(lit()).toMatch(/^Invoices/));
    fireEvent.click(tab('Menu'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
    expect(lit()).toBe('Menu');
    fireEvent.click(tab('Menu'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/more'));
    await waitFor(() => expect(document.querySelector('.dg-mobile-header-leading')).toBeNull());
    expect(scrollMobilePageToTop).not.toHaveBeenCalled();
    fireEvent.click(tab('Menu'));
    expect(scrollMobilePageToTop).toHaveBeenCalledTimes(1);
});
