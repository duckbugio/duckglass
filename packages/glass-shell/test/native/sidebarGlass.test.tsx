// Ported from DuckBug's WorkspaceSidebarGlass.test.tsx: the collapsed rail's brand mark becomes a
// native expand control only while the rail is hovered, from the web or from the native glass.
import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {SIDEBAR_COLLAPSED_STORAGE_KEY} from '../../src/chrome/sidebarState';
import {manifest} from '../fixtures/billing/app';
import {resetData} from '../fixtures/billing/data';
import {renderApp} from '../render';
import {native} from './harness';

vi.mock('@duckbugio/glass-native/react', async (original) =>
    (await import('./harness')).mockNativeReact(original),
);
vi.mock('@duckbugio/glass-native', async (original) =>
    (await import('./harness')).mockNativeBridge(original),
);

const BRAND = '.dg-shell-sidebar__brand-toggle';
const brand = () => {
    const call = native.calls.findLast(([, , anchor]) => anchor.current?.matches(BRAND));
    if (!call) throw new Error('Collapsed brand control was not configured');
    return {options: call[0], enabled: call[1]};
};

const collapsedToggle = () =>
    waitFor(() => {
        const element = document.querySelector<HTMLElement>(BRAND);
        if (!element) throw new Error('The collapsed rail has no brand toggle');
        return element;
    });

beforeEach(() => {
    native.reset();
    vi.stubEnv('TAURI_ENV_PLATFORM', 'windows');
});
afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
    window.localStorage.clear();
    resetData();
});

it('keeps the idle mark and enables glass across rail hover and native hover handoff', async () => {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, '1');
    renderApp('/invoices', {manifest: {...manifest, app: {...manifest.app, mark: <svg />}}});
    const toggle = await collapsedToggle();
    expect(toggle).toHaveAccessibleName('Open sidebar');
    expect(toggle.querySelector('.dg-shell-brand-mark svg')).toBeInTheDocument();
    expect(toggle).not.toHaveAttribute('data-bare');
    await waitFor(() => expect(brand().enabled).toBe(false));
    vi.useFakeTimers();
    const sidebar = toggle.closest('aside');
    if (!sidebar) throw new Error('Sidebar is missing');
    fireEvent.pointerEnter(sidebar, {pointerType: 'mouse', clientX: 20, clientY: 50});
    expect(brand().enabled).toBe(true);
    // The pointer leaves the web rail for the native glass drawn over it: the glass keeps it open.
    fireEvent.pointerLeave(sidebar, {pointerType: 'mouse'});
    act(() => brand().options.onHover?.(true));
    act(() => vi.advanceTimersByTime(150));
    expect(brand().enabled).toBe(true);
    act(() => brand().options.onHover?.(false));
    act(() => vi.advanceTimersByTime(150));
    expect(brand().enabled).toBe(false);
});

it('offers no brand control while the sidebar is expanded', async () => {
    renderApp('/invoices');
    await screen.findByRole('button', {name: 'Collapse sidebar', hidden: true});
    expect(document.querySelector(BRAND)).toBeNull();
    expect(native.calls.some(([, , anchor]) => anchor.current?.matches(BRAND))).toBe(false);
});

it('shows no initial when the app has no mark: the rail keeps the open-sidebar icon', async () => {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, '1');
    renderApp('/invoices');
    const toggle = await collapsedToggle();
    expect(toggle.querySelector('.dg-shell-brand-mark')).toBeNull();
    expect(toggle).toHaveAttribute('data-bare');
    expect(toggle).not.toHaveTextContent('B');
});
