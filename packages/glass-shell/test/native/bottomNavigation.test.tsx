// Ported from DuckBug's AppMobileBottomNavigation.test.tsx: a tap on the selected tab scrolls
// its root to the top, from the web dock and from the native tab bar alike.
import {act, fireEvent, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {scrollMobilePageToTop} from '../../src/chrome/scrollToTop';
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
