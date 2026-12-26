import {act, fireEvent, renderHook} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {isMobileNavigationBlocked} from './useIosBackSwipe';
import {navigationSettled, useInteractiveMobileBack} from './useInteractiveMobileBack';
import * as nativeGlass from '@duckbugio/glass-native';

beforeEach(() => {
    vi.useFakeTimers({toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance']});
});
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

const mount = (action: () => void, resetKey = 'route') => {
    const shell = document.createElement('div');
    document.body.append(shell);
    const initialProps: {key: string; destinationKey?: string} = {key: resetKey};
    const view = renderHook(
        ({key, destinationKey}) =>
            useInteractiveMobileBack(
                action,
                key,
                () => shell,
                () => !isMobileNavigationBlocked(),
                {destinationKey},
            ),
        {initialProps},
    );
    return {shell, view};
};
const translation = (shell: HTMLElement) =>
    Number(/translateX\(([-\d.]+)px\)/.exec(shell.style.transform)?.[1] ?? 0);

it('slides out on the frame clock, commits once, and shows the destination in place', () => {
    const action = vi.fn();
    const {shell, view} = mount(action);
    act(() => view.result.current.progress(100));
    expect(shell).toHaveAttribute('data-navigation-dragging', 'true');
    expect(shell.style.transform).toBe('translateX(100px)');
    act(() => view.result.current.finish(true));
    expect(shell).not.toHaveAttribute('data-navigation-dragging');
    act(() => vi.advanceTimersByTime(48));
    expect(translation(shell)).toBeGreaterThan(100);
    expect(action).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1000));
    expect(action).toHaveBeenCalledOnce();
    // The page waits off screen for the destination instead of sliding back in.
    expect(translation(shell)).toBe(innerWidth);
    act(() => vi.advanceTimersByTime(300));
    expect(translation(shell)).toBe(innerWidth);
    // The destination renders in the same shell: it is there at once, not pushed in.
    view.rerender({key: 'previous'});
    expect(shell.style.transform).toBe('');
    act(() => vi.advanceTimersByTime(1000));
    expect(shell.style.transform).toBe('');
    view.unmount();
    shell.remove();
});

it('keeps the list in place when the old Back destination unregisters after arrival', () => {
    const action = vi.fn();
    const {shell, view} = mount(action);
    view.rerender({key: 'detail', destinationKey: '/servers'});
    act(() => {
        view.result.current.progress(100);
        view.result.current.finish(true);
    });
    act(() => vi.advanceTimersByTime(1000));
    expect(action).toHaveBeenCalledOnce();
    view.rerender({key: 'list', destinationKey: '/servers'});
    expect(shell.style.transform).toBe('');

    view.rerender({key: 'list'});
    expect(shell.style.transform).toBe('');
    act(() => vi.advanceTimersByTime(32));
    expect(shell.style.transform).toBe('');
    view.unmount();
    shell.remove();
});

it('uncovers the previous screen where the page has left, with a parallax, and keeps its native mask open through arrival', () => {
    const underlay = document.createElement('div');
    underlay.setAttribute('data-back-underlay', '');
    const stage = document.createElement('div');
    stage.setAttribute('data-back-underlay-stage', '');
    underlay.append(stage);
    document.body.append(underlay);
    const {view} = mount(vi.fn());
    act(() => view.result.current.progress(innerWidth / 2));
    // The uncovered strip is exactly as wide as the page has moved.
    expect(underlay.style.width).toBe(`${innerWidth / 2}px`);
    // Halfway out, the previous screen still lies a sixth of the width to the left.
    expect(stage.style.transform).toBe(`translateX(${-0.5 * 0.3 * innerWidth}px)`);
    expect(underlay.style.getPropertyValue('--dg-back-progress')).toBe('0.5');
    act(() => view.result.current.finish(true));
    act(() => vi.advanceTimersByTime(1000));
    view.rerender({key: 'previous'});
    expect(underlay.style.width).toBe(`${innerWidth}px`);
    expect(stage.style.transform).toBe('translateX(0px)');
    expect(underlay.style.getPropertyValue('--dg-back-progress')).toBe('1');
    view.unmount();
    underlay.remove();
});

it('synchronizes native presentation on each Back frame without replaying cleanup geometry', () => {
    const {shell, view} = mount(vi.fn());
    const underlay = document.createElement('div');
    underlay.setAttribute('data-back-underlay', '');
    const stage = document.createElement('div');
    stage.setAttribute('data-back-underlay-stage', '');
    underlay.append(stage);
    document.body.append(underlay);
    const poses: string[][] = [];
    vi.spyOn(nativeGlass, 'syncNavigationPresentation').mockImplementation(() => {
        poses.push([shell.style.transform, underlay.style.width, stage.style.transform]);
    });
    for (const distance of [0, innerWidth / 2, innerWidth, innerWidth / 2]) {
        act(() => view.result.current.progress(distance));
        expect(poses.at(-1)).toEqual([
            `translateX(${distance}px)`,
            `${distance}px`,
            `translateX(${-(1 - distance / innerWidth) * 0.3 * innerWidth}px)`,
        ]);
    }
    act(() => view.result.current.finish(false));
    act(() => vi.advanceTimersByTime(1500));
    expect(poses.at(-1)).toEqual(['translateX(0px)', '0px', `translateX(${-0.3 * innerWidth}px)`]);
    act(() => view.result.current.finish(true));
    act(() => vi.advanceTimersByTime(1500));
    const beforeArrival = poses.length;
    view.rerender({key: 'previous'});
    expect(shell.style.transform).toBe('');
    expect(poses).toHaveLength(beforeArrival);
    expect(poses.at(-1)).toEqual([
        `translateX(${innerWidth}px)`,
        `${innerWidth}px`,
        'translateX(0px)',
    ]);
    view.unmount();
    underlay.remove();
});

it('uses the portal viewport and interrupts its Back on a touch in that document', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const owner = frame.contentDocument;
    if (!owner || !frame.contentWindow) throw new Error('Missing child document');
    Object.defineProperty(frame.contentWindow, 'innerWidth', {configurable: true, value: 360});
    const shell = owner.createElement('div');
    const underlay = owner.createElement('div');
    underlay.setAttribute('data-back-underlay', '');
    const stage = owner.createElement('div');
    stage.setAttribute('data-back-underlay-stage', '');
    underlay.append(stage);
    owner.body.append(shell, underlay);
    const action = vi.fn();
    const view = renderHook(() => useInteractiveMobileBack(action, 'child', () => shell));
    act(() => view.result.current.progress(180));
    expect(underlay.style.width).toBe('180px');
    expect(underlay.style.getPropertyValue('--dg-back-progress')).toBe('0.5');
    expect(stage.style.transform).toBe('translateX(-54px)');
    act(() => view.result.current.finish(true));
    fireEvent.pointerDown(shell);
    act(() => vi.advanceTimersByTime(1500));
    expect(action).not.toHaveBeenCalled();
    expect(shell.style.transform).toBe('');
    expect(underlay.style.width).toBe('0px');
    view.unmount();
    frame.remove();
});

it('slides a pushed screen in over the one it covers, as the reverse of a pop', () => {
    const underlay = document.createElement('div');
    underlay.setAttribute('data-back-underlay', '');
    const stage = document.createElement('div');
    stage.setAttribute('data-back-underlay-stage', '');
    underlay.append(stage);
    document.body.append(underlay);
    const {shell, view} = mount(vi.fn());
    act(() => view.result.current.enter());
    // Before its first frame the pushed screen is off screen over the whole predecessor.
    expect(translation(shell)).toBe(innerWidth);
    expect(underlay.style.width).toBe(`${innerWidth}px`);
    // It starts moving on the next frame, as a push starts on the tap.
    act(() => vi.advanceTimersByTime(17));
    expect(translation(shell)).toBeLessThan(innerWidth);
    expect(translation(shell)).toBeGreaterThan(0);
    act(() => vi.advanceTimersByTime(1500));
    expect(shell.style.transform).toBe('');
    expect(underlay.style.width).toBe('0px');
    expect(stage.style.transform).toBe(`translateX(${-0.3 * innerWidth}px)`);
    view.unmount();
    shell.remove();
    underlay.remove();
});

it('keeps the page in place when the pushed screen scrolls itself into view', () => {
    const {shell, view} = mount(vi.fn());
    shell.className = 'dg-app-shell--mobile';
    const shift = () => {
        document.body.scrollLeft = 120;
        fireEvent.scroll(document.body);
        return document.body.scrollLeft;
    };
    act(() => view.result.current.enter());
    expect(shift()).toBe(0);
    act(() => vi.advanceTimersByTime(1500));
    expect(shift()).toBe(120);
    document.body.scrollLeft = 0;
    view.unmount();
    shell.remove();
});

it('holds content that arrives during a push until the screen rests', async () => {
    const underlay = document.createElement('div');
    underlay.setAttribute('data-back-underlay', '');
    document.body.append(underlay);
    const {shell, view} = mount(vi.fn());
    await expect(navigationSettled()).resolves.toBeUndefined();
    act(() => view.result.current.enter());
    const applied = vi.fn();
    const pending = navigationSettled().then(applied);
    await act(async () => undefined);
    act(() => vi.advanceTimersByTime(120));
    await Promise.resolve();
    expect(applied).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1500));
    await pending;
    expect(applied).toHaveBeenCalledOnce();
    view.unmount();
    shell.remove();
    underlay.remove();
});

it('returns the page when a committed Back never arrives', () => {
    vi.useFakeTimers({
        toFake: [
            'requestAnimationFrame',
            'cancelAnimationFrame',
            'performance',
            'setTimeout',
            'clearTimeout',
        ],
    });
    const action = vi.fn();
    const {shell, view} = mount(action);
    act(() => {
        view.result.current.progress(100);
        view.result.current.finish(true);
    });
    act(() => vi.advanceTimersByTime(1000));
    expect(action).toHaveBeenCalledOnce();
    act(() => vi.advanceTimersByTime(700));
    expect(translation(shell)).toBeLessThan(innerWidth);
    act(() => vi.advanceTimersByTime(1000));
    expect(shell.style.transform).toBe('');
    view.unmount();
    shell.remove();
});

it('returns a released, uncommitted surface to rest', () => {
    const action = vi.fn();
    const {shell, view} = mount(action);
    act(() => {
        view.result.current.progress(60);
        view.result.current.finish(false);
    });
    act(() => vi.advanceTimersByTime(32));
    expect(translation(shell)).toBeGreaterThan(0);
    expect(translation(shell)).toBeLessThan(60);
    act(() => vi.advanceTimersByTime(1000));
    expect(shell.style.transform).toBe('');
    expect(action).not.toHaveBeenCalled();
    view.unmount();
    shell.remove();
});

it.each(['blur', 'touch', 'modal'] as const)('cancels a settling Back after %s', (interruption) => {
    const action = vi.fn();
    const {shell, view} = mount(action);
    act(() => {
        view.result.current.progress(100);
        view.result.current.finish(true);
    });
    act(() => vi.advanceTimersByTime(32));
    const modal = document.createElement('div');
    if (interruption === 'modal') {
        // A layer opened during the slide-out vetoes the commit when it settles.
        modal.setAttribute('aria-modal', 'true');
        document.body.append(modal);
    }
    if (interruption === 'blur') fireEvent(window, new Event('blur'));
    if (interruption === 'touch')
        fireEvent.touchStart(document, {touches: [{clientX: 20, clientY: 100}]});
    act(() => vi.advanceTimersByTime(2000));
    expect(action).not.toHaveBeenCalled();
    expect(shell.style.transform).toBe('');
    view.unmount();
    shell.remove();
    modal.remove();
});

it('catches a returning surface where it is', () => {
    const {shell, view} = mount(vi.fn());
    act(() => {
        view.result.current.progress(200);
        view.result.current.finish(false);
    });
    act(() => vi.advanceTimersByTime(48));
    const caught = translation(shell);
    expect(caught).toBeGreaterThan(0);
    expect(caught).toBeLessThan(200);
    act(() => view.result.current.progress(10));
    expect(translation(shell)).toBeCloseTo(caught + 10);
    view.unmount();
    shell.remove();
});

it('leaves a transform it did not write on a route reset', () => {
    const {shell, view} = mount(vi.fn());
    shell.style.transform = 'translateX(120px)';
    view.rerender({key: 'next'});
    expect(shell.style.transform).toBe('translateX(120px)');
    view.unmount();
    expect(shell.style.transform).toBe('translateX(120px)');
    shell.remove();
});
