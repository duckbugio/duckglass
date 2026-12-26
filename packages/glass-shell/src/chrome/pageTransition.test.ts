import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {pageTransition} from './pageTransition';

const root = document.documentElement;
let update: (() => Promise<void>) | undefined;
let finish: () => void;

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({matches: false}));
    update = undefined;
    Object.assign(document, {
        startViewTransition: (callback: () => Promise<void>) => {
            update = callback;
            return {
                finished: new Promise<void>((resolve) => {
                    finish = resolve;
                }),
            };
        },
    });
    root.classList.add('dg-native-shell_ios');
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'startViewTransition');
    root.classList.remove('dg-native-shell_ios');
    document.body.replaceChildren();
});

it('just navigates outside the iOS app and with reduced motion', () => {
    const navigate = vi.fn();
    root.classList.remove('dg-native-shell_ios');
    pageTransition(navigate);
    expect(navigate).toHaveBeenCalledOnce();
    root.classList.add('dg-native-shell_ios');
    vi.stubGlobal('matchMedia', () => ({matches: true}));
    pageTransition(navigate);
    expect(navigate).toHaveBeenCalledTimes(2);
    expect(update).toBeUndefined();
});

it('keeps the old page until the new one has its rows, but not for long', async () => {
    const navigate = vi.fn(() => {
        document.body.innerHTML =
            '<main class="dg-app-shell__content"><i class="dg-skeleton"></i></main>';
    });
    pageTransition(navigate);
    expect(root).toHaveAttribute('data-page-transition');
    const shown = vi.fn();
    const updated = update?.().then(shown);
    expect(navigate).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(100);
    expect(shown).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(150);
    expect(shown).toHaveBeenCalledOnce();
    await updated;
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(root).not.toHaveAttribute('data-page-transition');
});

it('keeps the state of a second change when it skips the first', async () => {
    pageTransition(vi.fn());
    const skipped = finish;
    pageTransition(vi.fn());
    skipped();
    await vi.advanceTimersByTimeAsync(0);
    expect(root).toHaveAttribute('data-page-transition');
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(root).not.toHaveAttribute('data-page-transition');
});
