// Ported from DuckBug's WorkspaceMobileHeader.test.tsx: the phone header's leading control and
// its swipe, on the web and as the native glass Back.
import {icons} from '@duckbugio/glass-icons';
import {MobileHeaderProviders} from '@duckbugio/glass-ui/internal';
import {useHeaderLead} from '@duckbugio/glass-ui/page';
import {act, fireEvent, render, screen} from '@testing-library/react';
import type {ComponentProps} from 'react';
import {MemoryRouter} from 'react-router';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {MobileHeader} from '../../src/chrome/MobileHeader';
import {native} from './harness';

const navigator = vi.hoisted(() => ({navigate: vi.fn()}));
vi.mock('@duckbugio/glass-native/react', async (original) =>
    (await import('./harness')).mockNativeReact(original),
);
vi.mock('@duckbugio/glass-native', async (original) =>
    (await import('./harness')).mockNativeBridge(original),
);
vi.mock('@duckbugio/glass-ui/native', async (original) => ({
    ...(await original<Record<string, unknown>>()),
    useNativeGlassNavigate: () => navigator.navigate,
}));

beforeEach(() => {
    native.reset();
    vi.stubEnv('TAURI_ENV_PLATFORM', 'ios');
});
afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
});

const header = (props: ComponentProps<typeof MobileHeader>, children?: React.ReactNode) => (
    <MemoryRouter>
        <MobileHeaderProviders>
            {children}
            <MobileHeader {...props} />
        </MobileHeaderProviders>
    </MemoryRouter>
);
const BACK = /back/i;
const MENU = /open navigation menu/i;

it('preserves the Back callback and routes modified native actions through the shared navigator', () => {
    const onBack = vi.fn();
    render(header({title: 'Profile', backHref: '/settings', onBack}));
    const control = native.control('a.dg-mobile-header-glass-control_leading');
    if (!control) throw new Error('Native Back was not configured');
    expect(control.items[0]).toMatchObject({title: 'Back', symbol: 'chevron.left'});
    const action = {surfaceId: 'back', itemId: 'action'};
    act(() => control.onAction?.(action));
    expect(onBack).toHaveBeenCalledOnce();
    const modified = {...action, modifiers: {meta: true, control: false, shift: false, alt: false}};
    act(() => control.onAction?.(modified));
    expect(onBack).toHaveBeenCalledOnce();
    expect(navigator.navigate).toHaveBeenCalledExactlyOnceWith('/settings', modified);
});

it('preserves the history fallback when a nested route has no parent URL', () => {
    const onBack = vi.fn();
    render(header({title: 'Payment result', backHref: null, showBackButton: true, onBack}));
    fireEvent.click(screen.getByRole('button', {name: BACK}));
    expect(onBack).toHaveBeenCalledOnce();
});

it('shows only Back on nested pages and only Menu on a root page', () => {
    const props = {title: 'Settings', onBack: vi.fn(), onOpenMenu: vi.fn()};
    const view = render(header({...props, backHref: '/settings'}));
    expect(screen.getByRole('link', {name: BACK})).toBeVisible();
    expect(screen.queryByRole('button', {name: MENU})).toBeNull();
    view.rerender(header({...props, backHref: null}));
    expect(screen.queryByRole('link', {name: BACK})).toBeNull();
    expect(screen.getByRole('button', {name: MENU})).toBeVisible();
});

it('opens the root menu from the content and reserves nested Back for the swipe', () => {
    const onOpenMenu = vi.fn();
    const onBack = vi.fn();
    const swipe = (x = 10, y = 110) => {
        fireEvent.touchStart(document, {touches: [{clientX: x, clientY: 100}]});
        fireEvent.touchEnd(document, {changedTouches: [{clientX: x + 100, clientY: y}]});
    };
    const view = render(header({title: 'Invoices', backHref: null, onBack, onOpenMenu}));
    // A mostly vertical drag is a scroll.
    swipe(10, 240);
    expect(onOpenMenu).not.toHaveBeenCalled();
    swipe(100);
    expect(onOpenMenu).toHaveBeenCalledOnce();
    swipe();
    expect(onOpenMenu).toHaveBeenCalledTimes(2);
    view.rerender(header({title: 'Profile', backHref: '/settings', onBack, onOpenMenu}));
    swipe(100);
    expect(onBack).toHaveBeenCalledOnce();
    swipe();
    expect(onBack).toHaveBeenCalledTimes(2);
    expect(onOpenMenu).toHaveBeenCalledTimes(2);
});

it('uses a registered page Back for swipes and its native leading artwork', () => {
    const onArticleBack = vi.fn();
    const onOpenMenu = vi.fn();
    const Lead = () => {
        useHeaderLead({label: 'Article Back', icon: icons.chevronLeft, onClick: onArticleBack});
        return null;
    };
    render(header({title: 'Knowledge', backHref: null, onBack: vi.fn(), onOpenMenu}, <Lead />));
    fireEvent.touchStart(document, {touches: [{clientX: 8, clientY: 300}]});
    fireEvent.touchEnd(document, {changedTouches: [{clientX: 160, clientY: 300}]});
    expect(onArticleBack).toHaveBeenCalledOnce();
    expect(onOpenMenu).not.toHaveBeenCalled();
    expect(
        native.calls.some(([model]) =>
            model.items.some(
                (item) => item.symbol === 'chevron.left' && item.title === 'Article Back',
            ),
        ),
    ).toBe(true);
});
