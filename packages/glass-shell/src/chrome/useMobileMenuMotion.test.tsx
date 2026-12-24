import {act, renderHook} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {syncMobileMenuPose, useMobileMenuMotion} from './useMobileMenuMotion';

const haptics = vi.hoisted(() => ({hapticSelection: vi.fn()}));
vi.mock('@duckbugio/glass-ui/haptics', () => haptics);

let shell: HTMLElement;
let menu: HTMLElement;
beforeEach(() => {
    vi.useFakeTimers({toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance']});
    haptics.hapticSelection.mockClear();
    shell = document.createElement('div');
    shell.className = 'dg-app-shell--mobile';
    menu = document.createElement('div');
    menu.className = 'dg-mobile-menu';
    document.body.append(shell, menu);
});
afterEach(() => {
    vi.useRealTimers();
    shell.remove();
    menu.remove();
});

const menuProgress = () => menu.style.getPropertyValue('--dg-menu-progress');
// jsdom reports a 1024px viewport, so the reveal travels min(360, 80vw) = 360px.
const WIDTH = 360;
/** How far the menu has come, in the finger's own pixels. */
const translation = () => Number(menuProgress()) * WIDTH;

it('opens on the frame clock and rests open with one haptic', () => {
    const {result} = renderHook(() => useMobileMenuMotion());
    act(() => result.current.finish(true));
    expect(result.current.open).toBe(true);
    expect(result.current.present).toBe(true);
    expect(shell.style.transform).toBe('');
    act(() => vi.advanceTimersByTime(64));
    expect(translation()).toBeGreaterThan(0);
    expect(translation()).toBeLessThan(WIDTH);
    // The menu follows the reveal through a progress on its own element, never the root:
    // a root variable would restyle the whole document on every frame.
    expect(Number(menuProgress())).toBeGreaterThan(0);
    expect(Number(menuProgress())).toBeLessThan(1);
    expect(document.documentElement.style.getPropertyValue('--dg-menu-progress')).toBe('');
    // A menu that mounts mid-motion takes the pose of the current frame before it paints.
    const late = document.createElement('div');
    syncMobileMenuPose(late);
    expect(late.style.getPropertyValue('--dg-menu-progress')).toBe(menuProgress());
    expect(haptics.hapticSelection).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1000));
    expect(shell).toHaveAttribute('data-native-fade', '1');
    expect(menuProgress()).toBe('');
    expect(haptics.hapticSelection).toHaveBeenCalledOnce();
    act(() => result.current.finish(true));
    act(() => vi.advanceTimersByTime(1000));
    expect(haptics.hapticSelection).toHaveBeenCalledOnce();
});

it('marks the shell from the first dragged frame and turns modal only once the menu rests', () => {
    const {result} = renderHook(() => useMobileMenuMotion());
    // The first frame of a swipe styles the shell itself: no page-wide restyle under the finger.
    act(() => result.current.progress(30));
    expect(shell).toHaveAttribute('data-menu-reveal');
    expect(result.current.present).toBe(true);
    expect(result.current.modal).toBe(false);
    act(() => result.current.progress(WIDTH / 2));
    expect(result.current.modal).toBe(false);
    act(() => result.current.finish(true));
    expect(result.current.modal).toBe(false);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.modal).toBe(true);
    expect(shell).toHaveAttribute('data-menu-reveal');
    // It stays modal while it leaves, and lets go of the shell once the page has returned.
    act(() => result.current.finish(false));
    act(() => vi.advanceTimersByTime(64));
    expect(result.current.modal).toBe(true);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.modal).toBe(false);
    expect(result.current.present).toBe(false);
    expect(shell).not.toHaveAttribute('data-menu-reveal');
});

it('keeps the drawer present until the menu has fully gone', () => {
    const {result} = renderHook(() => useMobileMenuMotion());
    act(() => result.current.finish(true));
    act(() => vi.advanceTimersByTime(1000));
    act(() => result.current.finish(false));
    expect(result.current.open).toBe(false);
    act(() => vi.advanceTimersByTime(64));
    expect(result.current.present).toBe(true);
    expect(translation()).toBeLessThan(WIDTH);
    expect(translation()).toBeGreaterThan(0);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.present).toBe(false);
    expect(shell).not.toHaveAttribute('data-native-fade');
    expect(menuProgress()).toBe('');
});

it('lets a finger catch an opening reveal where it is', () => {
    const {result} = renderHook(() => useMobileMenuMotion());
    act(() => result.current.finish(true));
    act(() => vi.advanceTimersByTime(48));
    const caught = translation();
    // The menu is open by intent, so the swipe reports a closing distance from the full width.
    act(() => result.current.progress(WIDTH - 10));
    expect(shell).toHaveAttribute('data-navigation-dragging', 'true');
    expect(translation()).toBeCloseTo(caught - 10);
    act(() => result.current.finish(false));
    expect(shell).not.toHaveAttribute('data-navigation-dragging');
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.present).toBe(false);
    expect(haptics.hapticSelection).not.toHaveBeenCalled();
});

it('does not repeat a haptic when a cancelled closing swipe restores the open menu', () => {
    const {result} = renderHook(() => useMobileMenuMotion());
    act(() => result.current.finish(true));
    act(() => vi.advanceTimersByTime(1000));
    act(() => result.current.progress(WIDTH - 40));
    act(() => result.current.finish(true));
    act(() => vi.advanceTimersByTime(1000));
    expect(haptics.hapticSelection).toHaveBeenCalledOnce();
    expect(shell).toHaveAttribute('data-native-fade', '1');
});

it('leaves a shell transform owned by another gesture', () => {
    const {result, unmount} = renderHook(() => useMobileMenuMotion());
    shell.style.transform = 'translateX(80px)';
    act(() => result.current.finish(false));
    act(() => vi.advanceTimersByTime(1000));
    expect(shell.style.transform).toBe('translateX(80px)');
    unmount();
    expect(shell.style.transform).toBe('translateX(80px)');
});

it('jumps to rest poses with reduced motion', () => {
    const matchMedia = vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
        matches: query.includes('reduce'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
    }));
    const {result} = renderHook(() => useMobileMenuMotion());
    act(() => result.current.finish(true));
    expect(shell).toHaveAttribute('data-native-fade', '1');
    expect(shell).toHaveAttribute('data-menu-reveal');
    expect(result.current.modal).toBe(true);
    expect(haptics.hapticSelection).toHaveBeenCalledOnce();
    act(() => result.current.finish(false));
    expect(shell).not.toHaveAttribute('data-native-fade');
    expect(shell).not.toHaveAttribute('data-menu-reveal');
    expect(result.current.present).toBe(false);
    matchMedia.mockRestore();
});

it('writes the reveal progress on the menu layer', () => {
    const layer = document.createElement('div');
    layer.className = 'dg-modal dg-drawer-backdrop';
    layer.append(menu);
    document.body.append(layer);
    const {result} = renderHook(() => useMobileMenuMotion());
    act(() => result.current.progress(WIDTH / 2));
    expect(Number(layer.style.getPropertyValue('--dg-menu-progress'))).toBeCloseTo(0.5);
    // The page's native controls have left by then.
    expect(shell.dataset.nativeFade).toBe('1');
    expect(shell).toHaveAttribute('data-menu-reveal', 'covered');
    // The menu inherits it: no second write under the moving page.
    expect(menu.style.getPropertyValue('--dg-menu-progress')).toBe('');
    act(() => result.current.finish(true));
    act(() => vi.advanceTimersByTime(1000));
    expect(layer.style.getPropertyValue('--dg-menu-progress')).toBe('');
    layer.remove();
});
