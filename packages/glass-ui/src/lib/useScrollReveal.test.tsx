import {act, fireEvent, render} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, onTestFinished, vi} from 'vitest';
import {useScrollReveal} from './useScrollReveal';

let callback: IntersectionObserverCallback;
let observer: IntersectionObserver;
const observe = vi.fn();
const disconnect = vi.fn();
const preference = {
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
};

function Example({
    ready = true,
    value = 1,
    replay = false,
}: {
    ready?: boolean;
    value?: number;
    replay?: boolean;
}) {
    const reveal = useScrollReveal<HTMLElement>(ready, {replay});
    return (
        <section ref={reveal} data-testid="section">
            <button type="button">{value}</button>
        </section>
    );
}

function intersect(
    target: Element,
    isIntersecting: boolean,
    intersectionRatio = isIntersecting ? 1 : 0,
) {
    act(() => {
        callback(
            [{target, isIntersecting, intersectionRatio} as IntersectionObserverEntry],
            observer,
        );
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    preference.matches = false;
    vi.stubGlobal('matchMedia', () => preference);
    vi.stubGlobal(
        'IntersectionObserver',
        class implements IntersectionObserver {
            readonly root = null;
            readonly rootMargin = '0px';
            readonly scrollMargin = '0px';
            readonly thresholds = [0];
            takeRecords = vi.fn(() => []);
            unobserve = vi.fn();
            observe = observe;
            disconnect = disconnect;
            constructor(handler: IntersectionObserverCallback) {
                callback = handler;
                observer = this;
            }
        },
    );
});
afterEach(() => vi.unstubAllGlobals());

describe('useScrollReveal', () => {
    it('waits for asynchronous content and reveals it only on entry', () => {
        const view = render(<Example ready={false} />);
        const section = view.getByTestId('section');
        expect(observe).not.toHaveBeenCalled();
        view.rerender(<Example />);
        expect(section).not.toHaveAttribute('data-scroll-reveal');
        intersect(section, false);
        expect(section).toHaveAttribute('data-scroll-reveal', 'pending');
        intersect(section, true);
        expect(section).toHaveAttribute('data-scroll-reveal', 'visible');
        expect(disconnect).toHaveBeenCalledTimes(1);
        view.rerender(<Example value={2} />);
        intersect(section, false);
        expect(section).toHaveAttribute('data-scroll-reveal', 'visible');
        expect(observe).toHaveBeenCalledTimes(1);
    });

    it('makes keyboard targets immediately visible without waiting for motion', () => {
        const view = render(<Example />);
        fireEvent.focusIn(view.getByRole('button'));
        expect(view.getByTestId('section')).toHaveAttribute('data-scroll-reveal', 'instant');
        expect(disconnect).toHaveBeenCalledTimes(1);
    });

    it('leaves content visible when motion is reduced or observation is unavailable', () => {
        preference.matches = true;
        const view = render(<Example />);
        expect(view.getByTestId('section')).not.toHaveAttribute('data-scroll-reveal');
        expect(observe).not.toHaveBeenCalled();
        view.unmount();
        preference.matches = false;
        vi.stubGlobal('IntersectionObserver', undefined);
        const fallback = render(<Example />);
        expect(fallback.getByTestId('section')).not.toHaveAttribute('data-scroll-reveal');
    });

    it('responds to preference changes and cleans up observers and listeners', () => {
        const view = render(<Example />);
        const onPreference = preference.addEventListener.mock.calls[0][1];
        preference.matches = true;
        act(() => onPreference());
        expect(view.getByTestId('section')).toHaveAttribute('data-scroll-reveal', 'instant');
        view.unmount();
        expect(disconnect).toHaveBeenCalledTimes(2);
        expect(preference.removeEventListener).toHaveBeenCalledWith('change', onPreference);
    });

    it('replays on reentry after leaving, without restarting during partial visibility or data updates', () => {
        const view = render(<Example replay />);
        const section = view.getByTestId('section');
        expect(section).toHaveAttribute('data-scroll-reveal', 'pending');
        intersect(section, true, 0.1);
        expect(section).toHaveAttribute('data-scroll-reveal', 'pending');
        intersect(section, true, 0.4);
        expect(section).toHaveAttribute('data-scroll-reveal', 'visible');
        intersect(section, true, 0.1);
        view.rerender(<Example replay value={2} />);
        expect(section).toHaveAttribute('data-scroll-reveal', 'visible');
        expect(observe).toHaveBeenCalledTimes(1);
        intersect(section, false);
        expect(section).toHaveAttribute('data-scroll-reveal', 'pending');
        intersect(section, true, 0.4);
        expect(section).toHaveAttribute('data-scroll-reveal', 'visible');
        expect(disconnect).not.toHaveBeenCalled();
    });

    it('keeps a focused replay target visible and resumes observation after focus leaves', () => {
        const view = render(<Example replay />);
        const section = view.getByTestId('section');
        act(() => view.getByRole('button').focus());
        expect(section).toHaveAttribute('data-scroll-reveal', 'instant');
        intersect(section, false);
        expect(section).toHaveAttribute('data-scroll-reveal', 'instant');
        act(() => view.getByRole('button').blur());
        intersect(section, false);
        expect(section).toHaveAttribute('data-scroll-reveal', 'pending');
        intersect(section, true);
        expect(section).toHaveAttribute('data-scroll-reveal', 'visible');
    });

    it('settles into the static state after the entrance, so moved rows do not replay it', async () => {
        const entrances: Array<() => void> = [];
        const animation = (endTime: number, timeline: unknown = document.timeline) => {
            let finish = () => undefined as void;
            const finished = new Promise<void>((resolve) => {
                finish = resolve;
            });
            if (Number.isFinite(endTime) && timeline === document.timeline) entrances.push(finish);
            return {timeline, finished, effect: {getComputedTiming: () => ({endTime})}};
        };
        // JSDOM has no Web Animations; the section reports its entrance, a heartbeat
        // loop and a scroll-driven parallax, and only the entrance ever finishes.
        Object.defineProperty(HTMLElement.prototype, 'getAnimations', {
            configurable: true,
            value: () => [animation(600), animation(Infinity), animation(1000, {})],
        });
        onTestFinished(() => {
            Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations');
        });
        const view = render(<Example replay />);
        const section = view.getByTestId('section');
        intersect(section, true, 0.4);
        expect(section).toHaveAttribute('data-scroll-reveal', 'visible');
        const settleWith = (finish?: () => void) =>
            act(async () => {
                finish?.();
                await new Promise((resolve) => setTimeout(resolve, 0));
            });
        await settleWith();
        expect(section).toHaveAttribute('data-scroll-reveal', 'visible');

        intersect(section, false);
        intersect(section, true, 0.4);
        // The first entrance ending must not cut the replayed one short.
        await settleWith(entrances[0]);
        expect(section).toHaveAttribute('data-scroll-reveal', 'visible');
        await settleWith(entrances[1]);
        expect(section).toHaveAttribute('data-scroll-reveal', 'instant');

        intersect(section, false);
        expect(section).toHaveAttribute('data-scroll-reveal', 'pending');
        intersect(section, true, 0.4);
        expect(section).toHaveAttribute('data-scroll-reveal', 'visible');
    });

    it('ends replay immediately if the user enables reduced motion', () => {
        const view = render(<Example replay />);
        preference.matches = true;
        act(() => preference.addEventListener.mock.calls[0][1]());
        expect(view.getByTestId('section')).toHaveAttribute('data-scroll-reveal', 'instant');
        expect(disconnect).toHaveBeenCalledTimes(1);
        view.unmount();
        expect(disconnect).toHaveBeenCalledTimes(2);
    });
});
