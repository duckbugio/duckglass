import {act, cleanup, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {ConfirmDialog} from '../components/ConfirmDialog/ConfirmDialog';
import {FilterSheet} from '../filters/FilterSheet/FilterSheet';
import {Dialog, Drawer} from './overlays';
import {LayoutMediaProvider} from '../layout/layoutMediaContext';
import {
    blocksNativeControl,
    dimsNativeControl,
    getNativeOverlayPresentation,
    obscuresNativeControl,
} from './useOverlayLayer';

const platform = vi.hoisted(() => ({phone: true}));
vi.mock('../lib/useMediaQuery', () => ({useMediaQuery: () => platform.phone}));
vi.mock('../platform/platform', () => ({
    isIPad: () => false,
    isIPhone: () => false,
    detectPlatform: () => (platform.phone ? 'ios' : 'macos'),
}));

beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        return this.classList.contains('dg-modal__surface')
            ? new DOMRect(10, 400, 380, 400)
            : new DOMRect(16, 60, 48, 48);
    });
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

const close = () => undefined;
const variants = {
    help: (open: boolean) => <Dialog open={open} onClose={close} title="Help" />,
    panel: (open: boolean) => <Dialog open={open} size="panel" onClose={close} title="Wizard" />,
    filter: (open: boolean) => (
        <FilterSheet open={open} onClose={close} title="Status">
            Options
        </FilterSheet>
    ),
    form: (open: boolean) => <Dialog.Form open={open} onOpenChange={close} title="Form" />,
    app: (open: boolean) => (
        <Dialog open={open} onClose={close} title="Details" size="m">
            <Dialog.Header caption="Details" />
            <Dialog.Body>Content</Dialog.Body>
        </Dialog>
    ),
    confirmation: (open: boolean) => (
        <ConfirmDialog
            open={open}
            title="Confirm"
            confirmLabel="Apply"
            cancelLabel="Cancel"
            onConfirm={close}
            onOpenChange={close}
        />
    ),
};

it('allows a compact filter sheet to expand', () => {
    platform.phone = true;
    render(variants.filter(true));
    expect(screen.getByRole('dialog').closest('.dg-modal')).toHaveClass(
        'dg-modal--sheet-expandable',
    );
});

it.each(
    Object.entries(variants).flatMap(([name, dialog]) =>
        [true, false].map((phone) => ({name, dialog, phone})),
    ),
)('retains background glass for $name on phone=$phone without caller flags', ({dialog, phone}) => {
    platform.phone = phone;
    const view = (open: boolean) => (
        <>
            <button>Page action</button>
            {dialog(open)}
        </>
    );
    const {rerender} = render(view(true));
    act(() => vi.advanceTimersByTime(1500));
    const anchor = screen.getByRole('button', {name: 'Page action', hidden: true});
    expect(obscuresNativeControl(anchor, false)).toBe(false);
    expect(dimsNativeControl(anchor)).toBe(!phone);
    expect(blocksNativeControl(anchor, false)).toBe(true);
    expect(screen.getByRole('dialog').hasAttribute('data-native-glass-sheet')).toBe(phone);
    if (phone) expect(screen.getByRole('dialog')).toHaveFocus();
    rerender(view(false));
    act(() => vi.advanceTimersByTime(1500));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(obscuresNativeControl(anchor, false)).toBe(false);
    expect(dimsNativeControl(anchor)).toBe(false);
    expect(blocksNativeControl(anchor, false)).toBe(false);
});

it('dims only controls below the top desktop dialog, not the top dialog itself', () => {
    platform.phone = false;
    render(
        <>
            <Dialog open onClose={close} title="First">
                <button>First action</button>
            </Dialog>
            <Dialog open onClose={close} title="Second">
                <button>Second action</button>
            </Dialog>
        </>,
    );
    const lower = screen.getByRole('button', {name: 'First action', hidden: true});
    const upper = screen.getByRole('button', {name: 'Second action'});
    expect(dimsNativeControl(lower)).toBe(true);
    expect(dimsNativeControl(upper)).toBe(false);
    expect(blocksNativeControl(lower, false)).toBe(true);
    expect(blocksNativeControl(upper, false)).toBe(false);
});

it('clips background glass for a large drawer without replacing it', () => {
    platform.phone = false;
    let top = 400;
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
        return this.hasAttribute('data-native-glass-sheet')
            ? new DOMRect(0, top, window.innerWidth, window.innerHeight)
            : new DOMRect(16, 60, 48, 48);
    });
    const {unmount} = render(
        <>
            <LayoutMediaProvider isMobileLayout={false}>
                <button>Background</button>

                <Drawer open onOpenChange={close} title="Details">
                    Content
                </Drawer>
            </LayoutMediaProvider>
        </>,
    );
    act(() => vi.advanceTimersByTime(1500));
    const anchor = screen.getByRole('button', {name: 'Background', hidden: true});
    for (top of [400, 80, 24, 0, 400]) {
        expect(obscuresNativeControl(anchor, false)).toBe(false);
        expect(blocksNativeControl(anchor, false)).toBe(true);
        expect(dimsNativeControl(anchor)).toBe(false);
        expect(getNativeOverlayPresentation(anchor)).toEqual({
            clip: {x: 0, y: 0, width: window.innerWidth, height: top},
            dimProgress: undefined,
        });
    }
    unmount();
    expect(getNativeOverlayPresentation(anchor).clip).toBeUndefined();
    expect(blocksNativeControl(anchor, false)).toBe(false);
});
