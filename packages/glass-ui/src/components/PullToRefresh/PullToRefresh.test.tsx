import {type ReactNode, useRef} from 'react';
import {act, createEvent, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {t} from '../../intl';
import {LayoutMediaProvider} from '../../layout/layoutMediaContext';
import {PullRefreshIndicatorContext, PullToRefresh, usePullToRefresh} from './PullToRefresh';
import {hapticImpact} from '../../haptics/index';
import {useOverlayLayer} from '../../core/useOverlayLayer';

vi.mock('../../haptics', () => ({hapticImpact: vi.fn()}));

const PullList = ({refresh}: {refresh: () => Promise<void>}) => {
    const {gestureProps, indicator, refreshing} = usePullToRefresh(refresh);
    return (
        <div data-testid="list" aria-busy={refreshing} {...gestureProps}>
            {indicator}
            Chats
        </div>
    );
};
const mobile = (children: React.ReactNode) =>
    render(<LayoutMediaProvider isMobileLayout>{children}</LayoutMediaProvider>);

const pullDown = (list: HTMLElement) => {
    fireEvent.touchStart(list, {touches: [{clientX: 10, clientY: 10}]});
    fireEvent.touchMove(list, {touches: [{clientX: 10, clientY: 110}]});
};

// React subscribes to the prefixed event in jsdom, which has no AnimationEvent constructor.
const finishCycle = (target: Element) => {
    fireEvent(
        target,
        Object.assign(new Event('webkitAnimationIteration', {bubbles: true}), {
            animationName: 'dg-pull-to-refresh-spin',
        }),
    );
};
const spinnerOf = (status: Element) => {
    const spinner = status.querySelector('[data-pull-refresh-cycle]');
    if (!spinner) throw new Error('Refresh spinner is missing');
    return spinner;
};

afterEach(() => vi.restoreAllMocks());

const ActiveOverlay = ({open}: {open: boolean}) => {
    useOverlayLayer({open, onClose: () => {}});
    return null;
};

const OverlayList = ({children}: {children: ReactNode}) => {
    const ref = useRef<HTMLDivElement>(null);
    useOverlayLayer({open: true, modal: true, ref, onClose: () => {}});
    return (
        <div ref={ref} role="dialog" aria-modal="true" aria-label="List settings">
            {children}
        </div>
    );
};

describe('mobile list pull to refresh', () => {
    it('refreshes on iPad when the list uses the wide layout', () => {
        vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPad)');
        const refresh = vi.fn().mockResolvedValue(undefined);
        render(
            <LayoutMediaProvider isMobileLayout={false}>
                <PullList refresh={refresh} />
            </LayoutMediaProvider>,
        );
        const list = screen.getByTestId('list');
        pullDown(list);
        fireEvent.touchEnd(list);
        expect(refresh).toHaveBeenCalledOnce();
    });

    it('refreshes once after a downward pull at the top', async () => {
        const refresh = vi.fn().mockResolvedValue(undefined);
        mobile(<PullList refresh={refresh} />);
        const list = screen.getByTestId('list');
        fireEvent.touchStart(list, {touches: [{clientX: 10, clientY: 10}]});
        const firstMove = createEvent.touchMove(list, {touches: [{clientX: 10, clientY: 18}]});
        fireEvent(list, firstMove);
        expect(firstMove.defaultPrevented).toBe(true);
        expect(hapticImpact).not.toHaveBeenCalled();
        fireEvent.touchMove(list, {touches: [{clientX: 10, clientY: 110}]});
        expect(list.querySelector('.dg-pull-to-refresh__indicator')).toHaveStyle({height: '60px'});
        fireEvent.touchMove(list, {touches: [{clientX: 10, clientY: 111}]});
        expect(hapticImpact).toHaveBeenCalledExactlyOnceWith('light');
        fireEvent.touchEnd(list);
        expect(refresh).toHaveBeenCalledTimes(1);
        finishCycle(spinnerOf(screen.getByRole('status')));
        await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    });

    it('keeps the indicator visible through one animation cycle even after a fast response', async () => {
        const refresh = vi.fn().mockResolvedValue(undefined);
        mobile(<PullList refresh={refresh} />);
        const list = screen.getByTestId('list');
        const refreshLabel = t('common.refresh');

        pullDown(list);
        expect(screen.queryByRole('status', {name: refreshLabel})).toBeNull();
        expect(list).toHaveAttribute('aria-busy', 'false');

        await act(async () => {
            fireEvent.touchEnd(list);
            expect(refresh).toHaveBeenCalledOnce();
        });
        const status = screen.getByRole('status', {name: refreshLabel});
        const sprite = spinnerOf(status);
        expect(list).toHaveAttribute('aria-busy', 'true');

        pullDown(list);
        fireEvent.touchEnd(list);
        expect(refresh).toHaveBeenCalledOnce();
        finishCycle(status);
        expect(status).toBeInTheDocument();

        finishCycle(sprite);
        expect(screen.queryByRole('status', {name: refreshLabel})).toBeNull();
        expect(list).toHaveAttribute('aria-busy', 'false');
    });

    it('keeps a slow request active after the animation and handles rejection', async () => {
        let fail!: (error: Error) => void;
        const refresh = vi.fn(
            () =>
                new Promise<void>((_, reject) => {
                    fail = reject;
                }),
        );
        mobile(<PullList refresh={refresh} />);
        const list = screen.getByTestId('list');
        pullDown(list);
        fireEvent.touchEnd(list);
        finishCycle(spinnerOf(screen.getByRole('status')));
        expect(screen.getByRole('status')).toBeVisible();
        await act(async () => fail(new Error('Unavailable')));
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('draws a custom indicator in place of the spinner', async () => {
        const refresh = vi.fn().mockResolvedValue(undefined);
        mobile(
            <PullToRefresh
                onRefresh={refresh}
                indicator={({refreshing}) => (
                    <i data-testid="mascot" data-pull-refresh-cycle="" data-on={refreshing} />
                )}
            >
                Chats
            </PullToRefresh>,
        );
        const list = screen.getByText('Chats');
        pullDown(list);
        await act(async () => fireEvent.touchEnd(list));
        expect(screen.getByTestId('mascot')).toHaveAttribute('data-on', 'true');
        finishCycle(screen.getByTestId('mascot'));
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('draws the app-wide indicator for every list that names none', async () => {
        const refresh = vi.fn().mockResolvedValue(undefined);
        mobile(
            <PullRefreshIndicatorContext
                value={({refreshing}) => (
                    <i data-testid="mascot" data-pull-refresh-cycle="" data-on={refreshing} />
                )}
            >
                <PullList refresh={refresh} />
            </PullRefreshIndicatorContext>,
        );
        const list = screen.getByTestId('list');
        pullDown(list);
        await act(async () => fireEvent.touchEnd(list));
        expect(screen.getByTestId('mascot')).toHaveAttribute('data-on', 'true');
    });

    it("lets a list's own indicator win over the app-wide one", async () => {
        const refresh = vi.fn().mockResolvedValue(undefined);
        mobile(
            <PullRefreshIndicatorContext value={() => <i data-testid="mascot" />}>
                <PullToRefresh
                    onRefresh={refresh}
                    indicator={() => <i data-testid="own" data-pull-refresh-cycle="" />}
                >
                    Chats
                </PullToRefresh>
            </PullRefreshIndicatorContext>,
        );
        const list = screen.getByText('Chats');
        pullDown(list);
        await act(async () => fireEvent.touchEnd(list));
        expect(screen.getByTestId('own')).toBeInTheDocument();
        expect(screen.queryByTestId('mascot')).toBeNull();
    });

    it('dismisses without an animation when Reduce Motion is enabled during a refresh', async () => {
        const media = Object.assign(new EventTarget(), {matches: false});
        vi.spyOn(window, 'matchMedia').mockReturnValue(media as MediaQueryList);
        const refresh = vi.fn().mockResolvedValue(undefined);
        mobile(<PullList refresh={refresh} />);
        const list = screen.getByTestId('list');
        pullDown(list);
        await act(async () => {
            fireEvent.touchEnd(list);
        });
        expect(screen.getByRole('status')).toBeVisible();
        act(() => {
            media.matches = true;
            media.dispatchEvent(new Event('change'));
        });
        expect(screen.queryByRole('status')).toBeNull();

        pullDown(list);
        await act(async () => {
            fireEvent.touchEnd(list);
        });
        expect(refresh).toHaveBeenCalledTimes(2);
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('leaves ordinary scrolling with the ancestor that owns it', () => {
        const refresh = vi.fn().mockResolvedValue(undefined);
        mobile(
            <div data-testid="scroller" style={{overflowY: 'auto'}}>
                <div style={{overflowY: 'auto'}}>
                    <PullList refresh={refresh} />
                </div>
            </div>,
        );
        const scroller = screen.getByTestId('scroller');
        const list = screen.getByTestId('list');
        const attempt = (clientX: number, clientY: number) => {
            fireEvent.touchStart(list, {touches: [{clientX: 10, clientY: 120}]});
            const move = createEvent.touchMove(list, {touches: [{clientX, clientY}]});
            fireEvent(list, move);
            fireEvent.touchEnd(list);
            expect(move.defaultPrevented).toBe(false);
        };

        scroller.scrollTop = 30;
        attempt(10, 220);
        scroller.scrollTop = 0;
        attempt(10, 20);
        attempt(130, 150);
        expect(refresh).not.toHaveBeenCalled();
        expect(list.querySelector('.dg-pull-to-refresh__indicator')).toBeNull();
    });

    it('discards a fully armed pull when the system cancels the touch', () => {
        const refresh = vi.fn().mockResolvedValue(undefined);
        mobile(<PullList refresh={refresh} />);
        const list = screen.getByTestId('list');
        pullDown(list);
        expect(list.querySelector('.dg-pull-to-refresh__indicator')).toBeVisible();
        fireEvent.touchCancel(list);
        expect(refresh).not.toHaveBeenCalled();
        expect(list.querySelector('.dg-pull-to-refresh__indicator')).toBeNull();
    });

    it('lets a nested list own its gesture without refreshing the outer list', () => {
        const outer = vi.fn().mockResolvedValue(undefined);
        const inner = vi.fn().mockResolvedValue(undefined);
        mobile(
            <PullToRefresh onRefresh={outer}>
                <PullToRefresh onRefresh={inner}>Nested list</PullToRefresh>
            </PullToRefresh>,
        );
        const target = screen.getByText('Nested list');
        pullDown(target);
        fireEvent.touchEnd(target);
        expect(inner).toHaveBeenCalledOnce();
        expect(outer).not.toHaveBeenCalled();
    });

    it('ignores pulls started inside editable and nested scrollable content', () => {
        const refresh = vi.fn().mockResolvedValue(undefined);
        mobile(
            <PullToRefresh onRefresh={refresh}>
                <input aria-label="Filter" />
                <div data-testid="nested" style={{overflowY: 'auto'}}>
                    Nested content
                </div>
            </PullToRefresh>,
        );
        const nested = screen.getByTestId('nested');
        Object.defineProperty(nested, 'scrollHeight', {value: 120});
        Object.defineProperty(nested, 'clientHeight', {value: 50});
        for (const target of [screen.getByRole('textbox', {name: 'Filter'}), nested]) {
            pullDown(target);
            fireEvent.touchEnd(target);
        }
        expect(refresh).not.toHaveBeenCalled();
    });

    it('cancels a pull if a back gesture claims the page before release', () => {
        const refresh = vi.fn().mockResolvedValue(undefined);
        mobile(
            <main data-testid="page">
                <PullList refresh={refresh} />
            </main>,
        );
        const list = screen.getByTestId('list');
        pullDown(list);
        screen.getByTestId('page').setAttribute('data-navigation-dragging', 'true');
        fireEvent.touchEnd(list);
        expect(refresh).not.toHaveBeenCalled();
        expect(list.querySelector('.dg-pull-to-refresh__indicator')).toBeNull();
    });

    it('does not refresh the page when an overlay opens before release', () => {
        const refresh = vi.fn().mockResolvedValue(undefined);
        const page = (overlay: boolean) => (
            <LayoutMediaProvider isMobileLayout>
                <PullList refresh={refresh} />
                <ActiveOverlay open={overlay} />
            </LayoutMediaProvider>
        );
        const {rerender} = render(page(false));
        const list = screen.getByTestId('list');
        pullDown(list);
        rerender(page(true));
        fireEvent.touchEnd(list);
        expect(refresh).not.toHaveBeenCalled();
        expect(list.querySelector('.dg-pull-to-refresh__indicator')).toBeNull();
    });

    it('leaves a list inside a modal to the swipe that closes it', async () => {
        const refresh = vi.fn().mockResolvedValue(undefined);
        mobile(
            <OverlayList>
                <PullList refresh={refresh} />
            </OverlayList>,
        );
        const list = screen.getByTestId('list');
        pullDown(list);
        await act(async () => {
            fireEvent.touchEnd(list);
        });
        expect(refresh).not.toHaveBeenCalled();
        expect(list.querySelector('.dg-pull-to-refresh__indicator')).toBeNull();
    });

    it('leaves desktop list gestures unchanged', () => {
        const refresh = vi.fn().mockResolvedValue(undefined);
        render(
            <LayoutMediaProvider isMobileLayout={false}>
                <PullList refresh={refresh} />
            </LayoutMediaProvider>,
        );
        const list = screen.getByTestId('list');
        pullDown(list);
        fireEvent.touchEnd(list);
        expect(list).not.toHaveAttribute('data-pull-to-refresh');
        expect(refresh).not.toHaveBeenCalled();
    });
});
