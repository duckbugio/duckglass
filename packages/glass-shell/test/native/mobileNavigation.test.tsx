// Ported from DuckBug's WorkspaceMobileNavigation.test.tsx: the native tab bar leaves room for
// the docked search circle, before the page's search mounts and while it expands.
import {act, screen, waitFor} from '@testing-library/react';
import {lazy} from 'react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {resetData} from '../../examples/billing/data';
import InvoicesPage from '../../examples/billing/InvoicesPage';
import {routes} from '../../examples/billing/app';
import {renderApp} from '../render';
import {native} from './harness';

vi.mock('@duckbug/glass-native/react', async (original) =>
    (await import('./harness')).mockNativeReact(original),
);
vi.mock('@duckbug/glass-native', async (original) =>
    (await import('./harness')).mockNativeBridge(original),
);

beforeEach(() => {
    native.reset();
    vi.stubEnv('TAURI_ENV_PLATFORM', 'ios');
});
afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    window.localStorage.clear();
    resetData();
});

/** The dock and its search circle where the layout puts them; `expanded` widens the search. */
function geometry(nav: DOMRect, dock: DOMRect, expanded?: DOMRect) {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
    ) {
        if (this.classList.contains('dg-mobile-nav')) return nav;
        if (this.classList.contains('dg-mobile-search-dock'))
            return expanded && this.querySelector('[data-search-expanded]') ? expanded : dock;
        return new DOMRect();
    });
}

const tabBar = () => native.last('tabBar')?.[0];

// The menu reveal holds the page 300px aside; a route opened from the menu docks its search
// before the page has returned.
it('reserves search room before the page mounts', async () => {
    geometry(new DOMRect(300, 740, 375, 72), new DOMRect(603, 744, 64, 64));
    let load = (_page: {default: typeof InvoicesPage}) => undefined as void;
    const Page = lazy(
        () =>
            new Promise<{default: typeof InvoicesPage}>((resolve) => {
                load = resolve;
            }),
    );
    const pending = routes.map((route) =>
        route.path === 'invoices' ? {...route, element: <Page />} : route,
    );
    renderApp('/invoices', {phone: true, routes: pending});
    await waitFor(() => expect(tabBar()?.trailingInset).toBe(72));
    // The circle is the loading screen's stand-in; the page's own field is not there yet.
    expect(
        document.querySelector('.dg-mobile-search-dock .dg-search-field--skeleton'),
    ).not.toBeNull();
    expect(document.querySelector('.dg-mobile-search-dock input')).toBeNull();
    await act(async () => load({default: InvoicesPage}));
    await screen.findAllByText('#1040 · Ada Lovelace');
    expect(document.querySelector('.dg-mobile-search-dock input')).not.toBeNull();
    expect(tabBar()?.trailingInset).toBe(72);
});

it('hides the native tab bar while the docked search expands and restores it on close', async () => {
    geometry(
        new DOMRect(0, 740, 430, 72),
        new DOMRect(352, 744, 62, 62),
        new DOMRect(16, 500, 398, 48),
    );
    renderApp('/invoices', {phone: true});
    await screen.findAllByText('#1040 · Ada Lovelace');
    await waitFor(() => expect(tabBar()?.trailingInset).toBe(78));
    // The bar waits for the startup splash to go.
    await waitFor(() => expect(tabBar()?.blocked).toBe(false));
    const dock = document.querySelector('.dg-mobile-search-dock');
    const search = dock?.querySelector('input');
    if (!search) throw new Error('The dock has no search field');
    act(() => search.setAttribute('data-search-expanded', 'true'));
    await waitFor(() => expect(tabBar()?.blocked).toBe(true));
    act(() => window.dispatchEvent(new Event('resize')));
    // The expanded field is not the circle: its width never becomes the tab bar's inset.
    expect(tabBar()?.trailingInset).toBe(78);
    act(() => search.removeAttribute('data-search-expanded'));
    await waitFor(() => expect(tabBar()?.blocked).toBe(false));
    expect(tabBar()?.trailingInset).toBe(78);
});

it('gives a section without a docked search the whole width', async () => {
    geometry(new DOMRect(0, 740, 430, 72), new DOMRect(352, 744, 62, 62));
    renderApp('/settings', {phone: true});
    await waitFor(() => expect(tabBar()?.items.map(({id}) => id)).toContain('settings'));
    expect(document.querySelector('.dg-mobile-search-dock')).toBeNull();
    expect(tabBar()?.trailingInset).toBe(0);
});
