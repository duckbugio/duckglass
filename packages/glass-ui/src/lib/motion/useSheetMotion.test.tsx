import {act, renderHook} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {useSheetMotion} from './useSheetMotion';

let surface: HTMLElement;
beforeEach(() => {
    vi.useFakeTimers({toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance']});
    surface = document.createElement('div');
    // The workspace layer stylesheet: translateY(100%) closed, animated with a transform transition.
    surface.style.transitionProperty = 'transform';
    surface.style.transitionDuration = '420ms';
    Object.defineProperty(surface, 'offsetHeight', {value: 400});
    document.body.append(surface);
});
afterEach(() => {
    vi.useRealTimers();
    surface.remove();
});
const offset = () => Number(/translateY\(([-\d.]+)px\)/.exec(surface.style.transform)?.[1]);

it('enters and exits on the frame clock, then hands rest poses back to the stylesheet', () => {
    const view = renderHook(({entered}) => useSheetMotion(() => surface, entered, true), {
        initialProps: {entered: false},
    });
    expect(surface.style.transform).toBe('');
    view.rerender({entered: true});
    expect(surface.style.transition).toBe('none');
    expect(offset()).toBe(400);
    act(() => vi.advanceTimersByTime(64));
    expect(offset()).toBeGreaterThan(0);
    expect(offset()).toBeLessThan(400);
    act(() => vi.advanceTimersByTime(1000));
    expect(surface.style.transform).toBe('');
    expect(surface.style.transition).toBe('');
    // The stylesheet transition is back once the sheet rests.
    surface.style.transitionProperty = 'transform';
    surface.style.transitionDuration = '420ms';
    view.rerender({entered: false});
    act(() => vi.advanceTimersByTime(64));
    expect(offset()).toBeGreaterThan(0);
    expect(offset()).toBeLessThan(400);
    view.unmount();
});

it('yields the surface to a Back swipe that starts during the entrance', () => {
    const view = renderHook(({entered}) => useSheetMotion(() => surface, entered, true), {
        initialProps: {entered: false},
    });
    view.rerender({entered: true});
    act(() => vi.advanceTimersByTime(32));
    surface.setAttribute('data-navigation-dragging', 'true');
    surface.style.transform = 'translateX(40px)';
    act(() => vi.advanceTimersByTime(1000));
    expect(surface.style.transform).toBe('translateX(40px)');
    expect(surface.style.transition).not.toBe('none');
    view.unmount();
});

it.each([
    ['no transition', 'none', '420ms'],
    ['an untimed default', 'all', '0s'],
    ['a reduced-motion fade', 'opacity', '140ms'],
])('leaves a surface with %s alone', (_, property, duration) => {
    surface.style.transitionProperty = property;
    surface.style.transitionDuration = duration;
    const view = renderHook(({entered}) => useSheetMotion(() => surface, entered, true), {
        initialProps: {entered: false},
    });
    view.rerender({entered: true});
    expect(surface.style.transform).toBe('');
    expect(surface.style.transitionProperty).toBe(property);
    view.unmount();
});

it('keeps the stylesheet transition without native glass and yields when glass turns off', () => {
    const view = renderHook(
        ({entered, enabled}) => useSheetMotion(() => surface, entered, enabled),
        {initialProps: {entered: false, enabled: false}},
    );
    view.rerender({entered: true, enabled: false});
    expect(surface.style.transform).toBe('');
    expect(surface.style.transitionProperty).toBe('transform');
    view.rerender({entered: false, enabled: true});
    view.rerender({entered: true, enabled: true});
    act(() => vi.advanceTimersByTime(32));
    expect(surface.style.transform).toMatch(/translateY/);
    view.rerender({entered: true, enabled: false});
    expect(surface.style.transform).toBe('');
    expect(surface.style.transition).not.toBe('none');
    act(() => vi.advanceTimersByTime(1000));
    expect(surface.style.transform).toBe('');
    view.unmount();
});
