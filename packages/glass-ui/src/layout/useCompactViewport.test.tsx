import {act, renderHook} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import {useCompactViewport} from './useCompactViewport';

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it('tracks keyboard geometry, coalesces events, and releases the mobile frame', () => {
    const viewport = Object.assign(new EventTarget(), {height: 874, scale: 1});
    vi.stubGlobal('visualViewport', viewport);
    let callback: FrameRequestCallback | undefined;
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((next) => {
        callback = next;
        return 1;
    });
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const view = renderHook(({enabled}) => useCompactViewport(enabled), {
        initialProps: {enabled: true},
    });
    const root = document.documentElement;
    const height = () => root.style.getPropertyValue('--dg-visible-height');
    expect(height()).toBe('874px');
    const inner = document.createElement('div');
    inner.scrollTop = 90;
    viewport.height = 471;
    act(() => {
        viewport.dispatchEvent(new Event('resize'));
        viewport.dispatchEvent(new Event('scroll'));
    });
    expect(raf).toHaveBeenCalledOnce();
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(403);
    act(() => callback?.(0));
    expect(height()).toBe('471px');
    expect(scroll).toHaveBeenCalledWith(0, 0);
    expect(inner.scrollTop).toBe(90);
    viewport.height = 874;
    act(() => viewport.dispatchEvent(new Event('resize')));
    act(() => callback?.(0));
    expect(height()).toBe('874px');
    viewport.scale = 2;
    viewport.height = 437;
    act(() => viewport.dispatchEvent(new Event('resize')));
    act(() => callback?.(0));
    expect(height()).toBe('874px');
    view.rerender({enabled: false});
    expect(cancel).toHaveBeenCalled();
    expect(root).not.toHaveClass('dg-mobile-viewport');
    expect(height()).toBe('');
    raf.mockClear();
    act(() => viewport.dispatchEvent(new Event('resize')));
    expect(raf).not.toHaveBeenCalled();
});

it('keeps a child sheet above its own keyboard despite opener theme updates and releases its listeners', async () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const child = iframe.contentWindow;
    if (!child) throw new Error('Expected a child viewport');
    const owner = child.document;
    const root = owner.documentElement;
    const viewport = Object.assign(new EventTarget(), {height: 844, scale: 1});
    Object.defineProperty(child, 'visualViewport', {value: viewport, configurable: true});
    Object.defineProperty(child, 'innerHeight', {value: 844});
    const scroll = vi.spyOn(child, 'scrollTo').mockImplementation(() => undefined);
    let frame: FrameRequestCallback | undefined;
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
        frame = callback;
        return 1;
    });
    const hook = renderHook(({enabled}) => useCompactViewport(enabled, owner), {
        initialProps: {enabled: true},
    });
    const height = () => root.style.getPropertyValue('--dg-visible-height');
    expect(height()).toBe('844px');
    viewport.height = 420;
    Object.defineProperty(child, 'scrollY', {value: 200, configurable: true});
    act(() => viewport.dispatchEvent(new Event('resize')));
    act(() => frame?.(0));
    expect(height()).toBe('420px');
    expect(scroll).toHaveBeenCalledWith(0, 0);
    await act(async () => {
        root.style.cssText = '--dg-visible-height: 844px; color-scheme: dark';
    });
    expect(height()).toBe('420px');
    expect(root.style.colorScheme).toBe('dark');
    viewport.height = 844;
    act(() => viewport.dispatchEvent(new Event('resize')));
    act(() => frame?.(0));
    expect(height()).toBe('844px');
    hook.rerender({enabled: false});
    expect(height()).toBe('');
    expect(root).not.toHaveClass('dg-mobile-viewport');
    raf.mockClear();
    await act(async () => {
        root.style.setProperty('--dg-visible-height', '123px');
        viewport.dispatchEvent(new Event('resize'));
    });
    expect(height()).toBe('123px');
    expect(raf).not.toHaveBeenCalled();
    hook.unmount();
    iframe.remove();
});

it('goes with a keyboard a native field announces and outlasts the lagging viewport', () => {
    vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'performance']});
    const viewport = Object.assign(new EventTarget(), {height: 874, scale: 1});
    vi.stubGlobal('visualViewport', viewport);
    vi.stubGlobal('innerHeight', 874);
    let callback: FrameRequestCallback | undefined;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((next) => {
        callback = next;
        return 1;
    });
    const view = renderHook(() => useCompactViewport(true));
    const height = () =>
        Number.parseFloat(document.documentElement.style.getPropertyValue('--dg-visible-height'));
    const frameAt = (ms: number) => {
        vi.advanceTimersByTime(ms);
        act(() => callback?.(performance.now()));
    };
    const announce = (overlap: number) =>
        window.dispatchEvent(
            new CustomEvent('native-glass:keyboard', {detail: {overlap, duration: 0.4}}),
        );
    announce(328);
    frameAt(100);
    expect(height()).toBeLessThan(874);
    expect(height()).toBeGreaterThan(546);
    frameAt(300);
    expect(height()).toBe(546);
    // WebKit still reports the full height: the announced one stands until it agrees.
    act(() => viewport.dispatchEvent(new Event('resize')));
    frameAt(0);
    expect(height()).toBe(546);
    viewport.height = 546;
    act(() => viewport.dispatchEvent(new Event('resize')));
    frameAt(0);
    viewport.height = 500;
    act(() => viewport.dispatchEvent(new Event('resize')));
    frameAt(0);
    expect(height()).toBe(500);
    // An announcement the page never confirms gives way to what the page reports.
    announce(0);
    frameAt(400);
    expect(height()).toBe(874);
    vi.advanceTimersByTime(1_000);
    expect(height()).toBe(500);
    view.unmount();
    vi.useRealTimers();
});
