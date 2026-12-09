import {type ReactNode, useRef, useState} from 'react';
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useNativeNavigation} from '@duckbugio/glass-native/react';
import {useNativeGlassSurface} from '../native/useNativeGlassSurface';
import {useHoverDisclosure} from '../lib/useHoverDisclosure';
import {
    type NativeBackground,
    blocksNativeControl,
    dimsNativeControl,
    hasNativeOwnerActivity,
    obscuresNativeControl,
    useOverlayLayer,
} from './useOverlayLayer';

vi.mock('@duckbugio/glass-native/react', () => ({useNativeNavigation: vi.fn(() => false)}));
vi.mock('../platform/isTauriShell', () => ({isTauriShell: () => true}));

const configuration = (id = 'first') => {
    const call = vi.mocked(useNativeNavigation).mock.calls.findLast((entry) => entry[1].id === id);
    if (!call) throw new Error('Native surface did not register');
    return call[1];
};
const picker = (open: boolean, id = 'first') =>
    configuration(id).onPickerOpenChange?.({surfaceId: id, itemId: 'action', open});
const search = (focused: boolean, id = 'first') =>
    configuration(id).onSearchFocusChange?.({surfaceId: id, itemId: 'action', focused});

const NativeControl = ({id, enabled = true}: {id: string; enabled?: boolean}) => {
    const anchor = useRef<HTMLButtonElement>(null);
    useNativeGlassSurface(
        anchor,
        {id, presentation: 'buttons', items: [], onAction: vi.fn()},
        enabled,
    );
    return <button ref={anchor}>{id}</button>;
};

const Layer = ({
    name,
    modal = false,
    passive = false,
    nativeMotion = false,
    nativeBackground,
    children,
}: {
    name: string;
    modal?: boolean;
    passive?: boolean;
    nativeMotion?: boolean;
    nativeBackground?: NativeBackground;
    children?: ReactNode;
}) => {
    const ref = useRef<HTMLDivElement>(null);
    useOverlayLayer({
        open: true,
        ref,
        modal,
        passive,
        nativeBackground,
        onClose: vi.fn(),
        autoFocus: false,
    });
    return (
        <div ref={ref} data-testid={name} data-native-glass-sheet={nativeMotion ? '' : undefined}>
            {children}
        </div>
    );
};

const HoverOwner = ({enabled = true}: {enabled?: boolean}) => {
    const [open, setOpen] = useState(true);
    const ref = useRef<HTMLDivElement>(null);
    const {hoverProps} = useHoverDisclosure(open, setOpen);
    useOverlayLayer({open, ref, onClose: () => setOpen(false)});
    if (!open) return null;
    return (
        <div ref={ref} data-testid="owner" tabIndex={-1} {...hoverProps}>
            <NativeControl id="first" enabled={enabled} />
            <NativeControl id="second" />
            <button>Web target</button>
        </div>
    );
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.clearAllMocks();
});

describe('native controls owned by web overlays', () => {
    it('keeps a distant dock visible but inert while a filter owns input', () => {
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
            this: Element,
        ) {
            return this.getAttribute('data-testid') === 'filter'
                ? new DOMRect(0, 100, 300, 200)
                : new DOMRect(16, 750, 360, 64);
        });
        render(
            <>
                <NativeControl id="dock" />
                <Layer name="filter" />
            </>,
        );
        const dock = screen.getByRole('button', {name: 'dock'});
        expect(blocksNativeControl(dock, true)).toBe(true);
        expect(obscuresNativeControl(dock, true)).toBe(false);
    });

    // A half sheet: the header lies under its dim only, the tab bar under the sheet itself.
    it('dims the glass a half sheet only dims and hides what the sheet covers', () => {
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
            this: Element,
        ) {
            if (this.getAttribute('data-testid') === 'sheet') return new DOMRect(0, 420, 390, 420);
            return this.textContent === 'header'
                ? new DOMRect(16, 60, 48, 48)
                : new DOMRect(16, 770, 300, 64);
        });
        render(
            <>
                <NativeControl id="header" />
                <NativeControl id="tabs" />
                <Layer name="sheet" modal nativeBackground="dimmed" />
            </>,
        );
        const header = screen.getByRole('button', {name: 'header', hidden: true});
        const tabs = screen.getByRole('button', {name: 'tabs', hidden: true});
        expect(obscuresNativeControl(header, false)).toBe(false);
        expect(dimsNativeControl(header)).toBe(true);
        expect(obscuresNativeControl(tabs, false)).toBe(true);
        expect(configuration('header')).toMatchObject({
            blocked: false,
            interactive: false,
            dimmed: true,
        });
        expect(configuration('tabs')).toMatchObject({blocked: true, dimmed: false});
    });

    it('clips the bottom bar as a sheet crosses it and keeps native ownership', () => {
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
            this: Element,
        ) {
            return this.getAttribute('data-testid') === 'sheet'
                ? new DOMRect(0, 700, 390, 200)
                : new DOMRect(16, 680, 350, 64);
        });
        render(
            <>
                <NativeControl id="tabs" />
                <Layer name="sheet" modal nativeBackground="dimmed" nativeMotion />
            </>,
        );
        const tabs = screen.getByRole('button', {name: 'tabs', hidden: true});
        const sheet = screen.getByTestId('sheet');
        sheet.parentElement?.style.setProperty('--dg-sheet-progress', '0.4');
        const surface = configuration('tabs');
        expect(surface).toMatchObject({blocked: false, interactive: false});
        expect(surface.getPresentation?.(tabs)).toEqual({
            clip: {x: 0, y: 0, width: window.innerWidth, height: 700},
            dimProgress: 0.4,
        });
    });

    it('uses the complete ownership stack for a visible upper sheet over a hidden lower modal', () => {
        render(
            <>
                <Layer name="lower" modal>
                    <NativeControl id="lower-action" />
                </Layer>
                <Layer name="upper" modal nativeBackground="visible">
                    <NativeControl id="upper-action" />
                </Layer>
            </>,
        );
        expect(configuration('upper-action')).toMatchObject({blocked: false, interactive: true});
        expect(configuration('lower-action')).toMatchObject({blocked: false, interactive: false});
    });

    it('keeps the top modal controls native while blocking the background and lower modal', () => {
        const lower = (
            <Layer name="lower" modal>
                <NativeControl id="first" />
            </Layer>
        );
        const {rerender} = render(
            <>
                <NativeControl id="background" />
                {lower}
            </>,
        );
        const first = screen.getByRole('button', {name: 'first', hidden: true});
        const background = screen.getByRole('button', {name: 'background', hidden: true});
        expect(blocksNativeControl(first, false)).toBe(false);
        expect(blocksNativeControl(background, false)).toBe(true);
        rerender(
            <>
                <NativeControl id="background" />
                {lower}
                <Layer name="upper" modal>
                    <NativeControl id="second" />
                </Layer>
            </>,
        );
        expect(blocksNativeControl(first, false)).toBe(true);
        expect(
            blocksNativeControl(screen.getByRole('button', {name: 'second', hidden: true}), false),
        ).toBe(false);
        rerender(
            <>
                <NativeControl id="background" />
                {lower}
            </>,
        );
        expect(blocksNativeControl(first, false)).toBe(false);
        expect(blocksNativeControl(background, false)).toBe(true);
    });

    it('retains native appearance behind a navigation reveal while keeping modal input blocked', () => {
        const background = <NativeControl id="background" />;
        const menu = <Layer name="menu" modal nativeBackground="visible" />;
        const view = render(
            <>
                {background}
                {menu}
            </>,
        );
        expect(configuration('background')).toMatchObject({blocked: false, interactive: false});
        view.rerender(
            <>
                {background}
                {menu}
                <Layer name="dialog" modal />
            </>,
        );
        expect(configuration('background')).toMatchObject({blocked: true, interactive: false});
        view.rerender(
            <>
                {background}
                {menu}
            </>,
        );
        expect(configuration('background')).toMatchObject({blocked: false, interactive: false});
        view.rerender(background);
        expect(configuration('background')).toMatchObject({blocked: false, interactive: true});
    });

    it('mounts new route controls natively during the navigation exit transition', () => {
        const menu = <Layer name="menu" modal nativeBackground="visible" />;
        const view = render(menu);
        view.rerender(
            <>
                <NativeControl id="new-route-action" />
                {menu}
            </>,
        );
        const first = vi
            .mocked(useNativeNavigation)
            .mock.calls.find((entry) => entry[1].id === 'new-route-action');
        expect(first?.[1]).toMatchObject({blocked: false, interactive: false});
    });

    it('allows the top nonmodal owner, but blocks lower owners, modal layers and overlapping tooltips', () => {
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
            new DOMRect(0, 0, 100, 40),
        );
        const owner = (
            <Layer name="owner">
                <NativeControl id="first" />
            </Layer>
        );
        const {rerender} = render(<>{owner}</>);
        const anchor = screen.getByRole('button', {name: 'first'});
        expect(blocksNativeControl(anchor, false)).toBe(false);
        expect(blocksNativeControl(anchor, true)).toBe(true);
        rerender(
            <>
                {owner}
                <Layer name="tooltip" passive />
            </>,
        );
        expect(blocksNativeControl(anchor, false)).toBe(true);
        rerender(
            <>
                {owner}
                <Layer name="nested" />
            </>,
        );
        expect(blocksNativeControl(anchor, false)).toBe(true);
        rerender(
            <>
                {owner}
                <Layer name="modal" modal />
            </>,
        );
        expect(blocksNativeControl(anchor, false)).toBe(true);
    });

    it('holds the hovered parent while a picker is active, then hands Escape back to that parent', () => {
        render(<HoverOwner />);
        const owner = screen.getByTestId('owner');
        act(() => picker(true));
        fireEvent.pointerLeave(owner, {pointerType: 'mouse'});
        act(() => vi.advanceTimersByTime(150));
        expect(screen.getByTestId('owner')).toBe(owner);
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(screen.getByTestId('owner')).toBe(owner);
        // Native Escape closes its own popover and reports this event before the next key.
        act(() => picker(false));
        act(() => vi.advanceTimersByTime(20));
        expect(owner).toHaveFocus();
        fireEvent.keyDown(owner, {key: 'Escape'});
        expect(screen.queryByTestId('owner')).not.toBeInTheDocument();
    });

    it('does not steal focus from a new web target or another native search', () => {
        render(<HoverOwner />);
        act(() => picker(true));
        act(() => picker(false));
        const web = screen.getByRole('button', {name: 'Web target'});
        web.focus();
        act(() => vi.advanceTimersByTime(20));
        expect(web).toHaveFocus();
        act(() => search(true));
        act(() => search(false));
        act(() => search(true, 'second'));
        act(() => vi.advanceTimersByTime(20));
        expect(web).toHaveFocus();
        expect(hasNativeOwnerActivity(screen.getByTestId('owner'))).toBe(true);
    });

    it('releases disabled and unmounted controls and ignores late focus events', () => {
        const {rerender, unmount} = render(<HoverOwner />);
        const owner = screen.getByTestId('owner');
        act(() => search(true));
        expect(hasNativeOwnerActivity(owner)).toBe(true);
        rerender(<HoverOwner enabled={false} />);
        expect(hasNativeOwnerActivity(owner)).toBe(false);
        act(() => search(true));
        expect(hasNativeOwnerActivity(owner)).toBe(false);
        unmount();
        act(() => picker(true));
        expect(hasNativeOwnerActivity(owner)).toBe(false);
    });
});
