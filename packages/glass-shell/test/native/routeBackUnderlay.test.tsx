// Ported from DuckBug's WorkspaceRouteBackUnderlay.test.tsx: the screen a Back swipe uncovers is
// the destination route itself, with its own title, and never outlives the screen it covers.
import {act, screen, waitFor, within} from '@testing-library/react';
import {Page} from '@duckbugio/glass-ui/page';
import {afterEach, assert, beforeEach, expect, it, vi} from 'vitest';
import {manifest as billing, routes as billingRoutes} from '../fixtures/billing/app';
import {resetData} from '../fixtures/billing/data';
import {renderApp} from '../render';
import {native} from './harness';

vi.mock('@duckbugio/glass-native/react', async (original) =>
    (await import('./harness')).mockNativeReact(original),
);
vi.mock('@duckbugio/glass-native', async (original) =>
    (await import('./harness')).mockNativeBridge(original),
);

beforeEach(() => {
    native.reset();
    vi.stubEnv('TAURI_ENV_PLATFORM', 'ios');
});
afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
    resetData();
});

const underlay = () => document.querySelector<HTMLElement>('[data-back-underlay]');
const titleIn = (element: HTMLElement) =>
    within(element)
        .queryAllByText(/./, {selector: '.dg-mobile-header-title__label'})
        .map((label) => label.textContent);

it.each([
    ['/settings/profile', 'Settings', 'Profile'],
    ['/settings/billing', 'Settings', 'Billing'],
    ['/invoices/settings', 'Invoices', 'Invoice settings'],
])('uses the destination route title in the covered preview for %s', async (path, back, live) => {
    renderApp(path, {phone: true});
    await waitFor(() => expect(underlay()).not.toBeNull());
    const preview = underlay();
    assert(preview);
    await waitFor(() => expect(titleIn(preview)).toEqual([back]));
    expect(titleIn(preview)).not.toContain(live);
});

it('leaves the Back underlay to a page that draws its own', async () => {
    const route = (path: string, title: string, ownsBackUnderlay: boolean) => ({
        path,
        element: (
            <Page>
                <p>{title}</p>
            </Page>
        ),
        handle: billing.route({title: () => title, parent: () => '/settings', ownsBackUnderlay}),
    });
    const routes = [
        ...billingRoutes,
        route('settings/shell-underlay', 'Shell underlay', false),
        route('settings/own-underlay', 'Own underlay', true),
    ];
    const shell = renderApp('/settings/shell-underlay', {routes, phone: true});
    await screen.findByText('Shell underlay', {selector: 'p'});
    await waitFor(() => expect(underlay()).not.toBeNull());
    shell.unmount();
    renderApp('/settings/own-underlay', {routes, phone: true});
    await screen.findByText('Own underlay', {selector: 'p'});
    expect(underlay()).toBeNull();
});

it('removes the previous-screen preview as soon as its route becomes live', async () => {
    const {router} = renderApp('/settings/profile', {phone: true});
    await waitFor(() => expect(underlay()).not.toBeNull());
    await act(() => router.navigate('/settings'));
    expect(underlay()).toBeNull();
});

it('does not carry an uncovered mask into a different destination preview', async () => {
    const {router} = renderApp('/settings/profile', {phone: true});
    await waitFor(() => expect(underlay()).not.toBeNull());
    const previous = underlay();
    assert(previous);
    previous.style.width = '430px';
    previous.style.setProperty('--back-progress', '1');
    // A replace, not a push: a push paints its own entrance on the new underlay. The other screen
    // is a child of another parent, so its underlay previews a different destination.
    await act(() => router.navigate('/account/contacts', {replace: true}));
    // Between the two routes there may be no underlay at all; wait for the new one itself. Its
    // route loads lazily, which takes over a second on a CI runner.
    await waitFor(
        () => {
            const current = underlay();
            expect(current).not.toBeNull();
            expect(current).not.toBe(previous);
        },
        {timeout: 5000},
    );
    const next = underlay();
    assert(next);
    expect(previous.isConnected).toBe(false);
    expect(next.style.width).toBe('');
    expect(next.style.getPropertyValue('--back-progress')).toBe('');
});

it('slides a pushed screen in over the parent it renders under itself', async () => {
    const {router} = renderApp('/account', {phone: true});
    await waitFor(() => expect(router.state.location.pathname).toBe('/account'));
    const widths: string[] = [];
    const observer = new MutationObserver(() => {
        const width = underlay()?.style.width;
        if (width) widths.push(width);
    });
    observer.observe(document.body, {subtree: true, attributes: true, attributeFilter: ['style']});
    await act(() => router.navigate('/account/contacts'));
    await waitFor(() => expect(widths).toContain(`${window.innerWidth}px`), {timeout: 5000});
    observer.disconnect();
});
