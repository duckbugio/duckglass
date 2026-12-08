import {act, cleanup, fireEvent, render} from '@testing-library/react';
import {createPortal} from 'react-dom';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {LayoutMediaProvider} from '../layout/layoutMediaContext';
import {ScrollArea} from './ScrollArea';
import {isHTMLElement} from '../lib/dom/guards';

const resizes: Array<{
    observe: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    notify: () => void;
}> = [];
const mutations: Array<{
    observe: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    notify: () => void;
}> = [];
const frames = new Map<number, FrameRequestCallback>();
let nextFrame = 0;
function fixture(mobile: boolean, portal = false) {
    const area = (
        <ScrollArea>
            <div>Content</div>
        </ScrollArea>
    );
    return (
        <LayoutMediaProvider isMobileLayout={mobile}>
            <div className={mobile ? 'dg-app-shell--mobile' : 'dg-app-shell'}>
                {portal ? createPortal(area, document.body) : area}
            </div>
        </LayoutMediaProvider>
    );
}
function viewport() {
    const node = document.querySelector('.dg-scroll-area__viewport');
    if (!isHTMLElement(node)) throw new Error('Missing viewport');
    Object.defineProperties(node, {
        clientHeight: {configurable: true, value: 100},
        scrollHeight: {configurable: true, value: 400},
    });
    return node;
}
function flush() {
    act(() => {
        const pending = [...frames.values()];
        frames.clear();
        pending.forEach((callback) => callback(0));
    });
}
beforeEach(() => {
    resizes.length = 0;
    mutations.length = 0;
    frames.clear();
    nextFrame = 0;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
        const id = ++nextFrame;
        frames.set(id, callback);
        return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe = vi.fn();
            disconnect = vi.fn();
            notify: () => void;
            constructor(callback: () => void) {
                this.notify = callback;
                resizes.push(this);
            }
        },
    );
    vi.stubGlobal(
        'MutationObserver',
        class {
            observe = vi.fn();
            disconnect = vi.fn();
            notify: () => void;
            constructor(callback: () => void) {
                this.notify = callback;
                mutations.push(this);
            }
        },
    );
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('ScrollArea observer ownership', () => {
    it('skips hidden local fade work inside the mobile shell', () => {
        render(fixture(true));
        fireEvent.scroll(viewport());
        expect(resizes).toHaveLength(0);
        expect(mutations).toHaveLength(0);
        expect(frames.size).toBe(0);
    });
    it.each(['desktop', 'portal', 'standalone'])(
        'retains observers and edge updates for %s',
        (mode) => {
            render(
                mode === 'standalone' ? (
                    <ScrollArea>Content</ScrollArea>
                ) : (
                    fixture(mode === 'portal', mode === 'portal')
                ),
            );
            const owner = viewport();
            expect(resizes).toHaveLength(1);
            expect(mutations).toHaveLength(1);
            expect(resizes[0].observe).toHaveBeenCalledWith(owner);
            expect(resizes[0].observe).toHaveBeenCalledWith(owner.firstElementChild);
            expect(mutations[0].observe).toHaveBeenCalledWith(owner.firstElementChild, {
                childList: true,
                subtree: true,
            });
            owner.scrollTop = 50;
            fireEvent.scroll(owner);
            flush();
            expect(owner.parentElement).toHaveClass(
                'dg-scroll-area--fade-top',
                'dg-scroll-area--fade-bottom',
            );
            owner.scrollTop = 300;
            act(() => resizes[0].notify());
            flush();
            expect(owner.parentElement).not.toHaveClass('dg-scroll-area--fade-bottom');
            owner.scrollTop = 0;
            act(() => mutations[0].notify());
            flush();
            expect(owner.parentElement).not.toHaveClass('dg-scroll-area--fade-top');
        },
    );
    it('cancels pending work on mobile entry and schedules fresh work after desktop reentry', () => {
        const view = render(fixture(false));
        const owner = viewport();
        fireEvent.scroll(owner);
        expect(frames.size).toBe(1);
        view.rerender(fixture(true));
        expect(frames.size).toBe(0);
        expect(resizes[0].disconnect).toHaveBeenCalledOnce();
        expect(mutations[0].disconnect).toHaveBeenCalledOnce();
        fireEvent.scroll(owner);
        expect(frames.size).toBe(0);
        view.rerender(fixture(false));
        expect(resizes).toHaveLength(2);
        expect(owner.parentElement).toHaveClass('dg-scroll-area--fade-bottom');
        owner.scrollTop = 300;
        fireEvent.scroll(owner);
        expect(frames.size).toBe(1);
        flush();
        expect(owner.parentElement).not.toHaveClass('dg-scroll-area--fade-bottom');
        fireEvent.scroll(owner);
        view.unmount();
        expect(frames.size).toBe(0);
        expect(resizes[1].disconnect).toHaveBeenCalledOnce();
        expect(mutations[1].disconnect).toHaveBeenCalledOnce();
        fireEvent.scroll(owner);
        expect(frames.size).toBe(0);
    });
});
