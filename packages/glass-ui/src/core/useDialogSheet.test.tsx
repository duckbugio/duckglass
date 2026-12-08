import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {t} from '../intl';
import {Dialog} from './overlays';

const media = vi.hoisted(() => ({phone: true}));
vi.mock('../lib/useMediaQuery', () => ({useMediaQuery: () => media.phone}));

beforeEach(() => {
    media.phone = true;
    vi.useFakeTimers({toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance']});
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const renderSheet = (props: {
    open?: boolean;
    onClose?: () => void;
    onExited?: () => void;
    disableOutsideClick?: boolean;
    nativeDismissGuard?: boolean;
    expandable?: boolean;
    sheetMode?: 'compact' | 'large';
}) => {
    const onClose = props.onClose ?? vi.fn();
    const view = render(
        <Dialog
            expandable={props.expandable}
            sheetMode={props.sheetMode}
            open={props.open ?? true}
            onClose={onClose}
            onExited={props.onExited}
            disableOutsideClick={props.disableOutsideClick}
            nativeDismissGuard={props.nativeDismissGuard}
        >
            <p>Share chat</p>
        </Dialog>,
    );
    const surface = () => document.querySelector<HTMLElement>('.dg-modal__surface');
    return {view, onClose, surface};
};
const offset = (surface: HTMLElement | null) =>
    Number(/translateY\(([-\d.]+)px\)/.exec(surface?.style.transform ?? '')?.[1] ?? 0);
// A finger pulling the sheet down from y=300 in steps, then lifting.
const pull = (surface: HTMLElement, distance: number, steps = 4, frameMs = 16) => {
    fireEvent.touchStart(surface, {touches: [{clientX: 200, clientY: 300}]});
    for (let step = 1; step <= steps; step++) {
        act(() => vi.advanceTimersByTime(frameMs));
        fireEvent.touchMove(surface, {
            touches: [{clientX: 200, clientY: 300 + (distance * step) / steps}],
        });
    }
};

it('rises from the bottom edge on a phone and settles without advertising resizable detents', () => {
    const {surface} = renderSheet({});
    expect(document.querySelector('.dg-modal')).toHaveClass('dg-modal--sheet');
    expect(document.querySelector('.dg-dialog__grabber')).toBeNull();
    // Below the bottom edge before its first frame, then on the spring.
    expect(offset(surface())).toBeGreaterThan(0);
    act(() => vi.advanceTimersByTime(1500));
    expect(surface()?.style.transform).toBe('');
});

it('follows a downward pull and closes after it passes a third of its travel', () => {
    const {surface, onClose} = renderSheet({});
    act(() => vi.advanceTimersByTime(1500));
    const sheet = surface() as HTMLElement;
    pull(sheet, innerHeight * 0.5);
    expect(offset(sheet)).toBeGreaterThan(innerHeight * 0.3);
    expect(document.querySelector('.dg-modal')?.getAttribute('style')).toContain(
        '--dg-sheet-progress',
    );
    fireEvent.touchEnd(sheet);
    act(() => vi.advanceTimersByTime(1500));
    expect(onClose).toHaveBeenCalledOnce();
});

it('returns after a short pull and never dismisses a dialog that refuses outside dismissal', () => {
    const short = renderSheet({});
    act(() => vi.advanceTimersByTime(1500));
    const sheet = short.surface() as HTMLElement;
    // Slowly: a quick short pull is a flick, which dismisses like a long one.
    pull(sheet, 60, 3, 150);
    fireEvent.touchEnd(sheet);
    act(() => vi.advanceTimersByTime(1500));
    expect(short.onClose).not.toHaveBeenCalled();
    expect(sheet.style.transform).toBe('');
    short.view.unmount();

    const locked = renderSheet({disableOutsideClick: true});
    act(() => vi.advanceTimersByTime(1500));
    const lockedSheet = locked.surface() as HTMLElement;
    pull(lockedSheet, innerHeight * 0.8);
    fireEvent.touchEnd(lockedSheet);
    act(() => vi.advanceTimersByTime(1500));
    expect(locked.onClose).not.toHaveBeenCalled();
});

it('slides away before unmounting when closed by its own controls', () => {
    const onExited = vi.fn();
    const {view, onClose} = renderSheet({onExited});
    act(() => vi.advanceTimersByTime(1500));
    view.rerender(
        <Dialog open={false} onClose={onClose} onExited={onExited}>
            <p>Share chat</p>
        </Dialog>,
    );
    expect(screen.getByText('Share chat')).toBeTruthy();
    expect(onExited).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1500));
    expect(screen.queryByText('Share chat')).toBeNull();
    expect(onExited).toHaveBeenCalledOnce();
});

it('stays a centered dialog off phones', () => {
    media.phone = false;
    const {view, onClose} = renderSheet({});
    expect(document.querySelector('.dg-modal')).not.toHaveClass('dg-modal--sheet');
    expect(document.querySelector('.dg-dialog__grabber')).toBeNull();
    view.rerender(
        <Dialog open={false} onClose={onClose}>
            <p>Share chat</p>
        </Dialog>,
    );
    expect(screen.queryByText('Share chat')).toBeNull();
});

it('drops a plain Cancel from a sheet footer, which its close control repeats', () => {
    const footer = (cancel: string) => (
        <Dialog open onClose={vi.fn()}>
            <Dialog.Footer textButtonCancel={cancel} textButtonApply="Save" />
        </Dialog>
    );
    const view = render(footer(t('common.cancel')));
    expect(screen.queryByRole('button', {name: t('common.cancel')})).toBeNull();
    expect(screen.getByRole('button', {name: 'Save'})).toBeTruthy();
    // A named choice stays.
    view.rerender(footer('Later'));
    expect(screen.getByRole('button', {name: 'Later'})).toBeTruthy();
    view.unmount();
    // Off phones the footer keeps its Cancel.
    media.phone = false;
    render(footer(t('common.cancel')));
    expect(screen.getByRole('button', {name: t('common.cancel')})).toBeTruthy();
});

it('resists an upward pull, springs back and never dismisses while stretched', () => {
    const {surface, onClose} = renderSheet({});
    act(() => vi.advanceTimersByTime(1500));
    const sheet = surface() as HTMLElement;
    pull(sheet, -180, 6);
    expect(offset(sheet)).toBeLessThan(-10);
    expect(offset(sheet)).toBeGreaterThan(-64);
    const released = offset(sheet);
    fireEvent.touchEnd(sheet);
    expect(offset(sheet)).toBe(released);
    act(() => vi.advanceTimersByTime(200));
    expect(offset(sheet)).not.toBe(released);
    act(() => vi.advanceTimersByTime(1500));
    expect(sheet.style.transform).toBe('');
    expect(onClose).not.toHaveBeenCalled();
});

it('leaves upward scrolling to long content but lets its header stretch', () => {
    const {surface} = renderSheet({});
    act(() => vi.advanceTimersByTime(1500));
    const sheet = surface() as HTMLElement;
    const content = screen.getByText('Share chat');
    content.style.overflowY = 'auto';
    Object.defineProperties(content, {scrollHeight: {value: 1000}, clientHeight: {value: 200}});
    pull(content, -120);
    expect(offset(sheet)).toBe(0);
    fireEvent.touchEnd(content);
    content.scrollTop = 100;
    pull(content, 120);
    expect(offset(sheet)).toBe(0);
    fireEvent.touchEnd(content);
    pull(sheet, -120);
    expect(offset(sheet)).toBeLessThan(0);
});

it('returns from a cancelled downward gesture even beyond the dismissal threshold', () => {
    const {surface, onClose} = renderSheet({});
    act(() => vi.advanceTimersByTime(1500));
    const sheet = surface() as HTMLElement;
    pull(sheet, innerHeight * 0.6);
    fireEvent.touchCancel(sheet);
    act(() => vi.advanceTimersByTime(1500));
    expect(onClose).not.toHaveBeenCalled();
    expect(sheet.style.transform).toBe('');
});

it('uses the same surface for large dialogs and expandable compact sheets', () => {
    const {surface, onClose} = renderSheet({expandable: true});
    act(() => vi.advanceTimersByTime(1500));
    const node = surface() as HTMLElement;
    vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 468, 370, 300));
    pull(node, -600, 8, 80);
    expect(
        Number.parseFloat(
            (node.parentElement as HTMLElement).style.getPropertyValue('--dg-sheet-layer-inset'),
        ),
    ).toBeLessThan(10);
    fireEvent.touchEnd(node);
    act(() => vi.advanceTimersByTime(1500));
    expect(surface()).toBe(node);
    expect(
        (node.parentElement as HTMLElement).style.getPropertyValue('--dg-sheet-layer-inset'),
    ).toBe('0px');
    expect(onClose).not.toHaveBeenCalled();
    pull(node, 500, 8, 80);
    fireEvent.touchEnd(node);
    act(() => vi.advanceTimersByTime(1500));
    expect(
        (node.parentElement as HTMLElement).style.getPropertyValue('--dg-sheet-layer-inset'),
    ).toBe('10px');
    expect(onClose).not.toHaveBeenCalled();
});

it('starts large mode without requiring an expansion gesture', () => {
    renderSheet({sheetMode: 'large'});
    expect(document.querySelector('.dg-modal')).toHaveClass('dg-modal--sheet-large');
});

it('expands a coalesced swipe with a single move event', () => {
    const {surface, onClose} = renderSheet({expandable: true});
    act(() => vi.advanceTimersByTime(1500));
    const node = surface() as HTMLElement;
    vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 468, 370, 300));
    pull(node, -600, 1, 100);
    fireEvent.touchEnd(node);
    act(() => vi.advanceTimersByTime(1500));
    expect(
        (node.parentElement as HTMLElement).style.getPropertyValue('--dg-sheet-layer-inset'),
    ).toBe('0px');
    expect(onClose).not.toHaveBeenCalled();
});

it('preserves the expanded detent when dismissal is interrupted by reopening', () => {
    const {surface, view, onClose} = renderSheet({expandable: true});
    act(() => vi.advanceTimersByTime(1500));
    const node = surface() as HTMLElement;
    vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 468, 370, 300));
    pull(node, -600, 1, 100);
    fireEvent.touchEnd(node);
    act(() => vi.advanceTimersByTime(1500));
    const content = (open: boolean) => (
        <Dialog open={open} expandable onClose={onClose}>
            <p>Share chat</p>
        </Dialog>
    );
    view.rerender(content(false));
    act(() => vi.advanceTimersByTime(32));
    view.rerender(content(true));
    act(() => vi.advanceTimersByTime(1500));
    expect(surface()).toBe(node);
    expect(
        (node.parentElement as HTMLElement).style.getPropertyValue('--dg-sheet-layer-inset'),
    ).toBe('0px');
    pull(node, 600, 1, 100);
    fireEvent.touchEnd(node);
    act(() => vi.advanceTimersByTime(1500));
    expect(
        (node.parentElement as HTMLElement).style.getPropertyValue('--dg-sheet-layer-inset'),
    ).toBe('10px');
    expect(onClose).not.toHaveBeenCalled();
});

it('releases mobile geometry when an expanded sheet changes to desktop layout', () => {
    const {surface, view, onClose} = renderSheet({expandable: true});
    act(() => vi.advanceTimersByTime(1500));
    const node = surface() as HTMLElement;
    vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 468, 370, 300));
    pull(node, -600, 1, 100);
    fireEvent.touchEnd(node);
    act(() => vi.advanceTimersByTime(32));
    media.phone = false;
    view.rerender(
        <Dialog open expandable onClose={onClose}>
            <p>Share chat</p>
        </Dialog>,
    );
    act(() => vi.advanceTimersByTime(1500));
    expect(surface()).toBe(node);
    expect(node.style.transform).toBe('');
    const backdrop = node.parentElement as HTMLElement;
    expect(backdrop.style.getPropertyValue('--dg-sheet-height')).toBe('');
    expect(backdrop.style.getPropertyValue('--dg-sheet-layer-inset')).toBe('');
    expect(backdrop).not.toHaveClass('dg-modal--sheet');
});

it('keeps a guarded sheet visible when its close request is rejected', () => {
    const {surface, onClose} = renderSheet({nativeDismissGuard: true});
    act(() => vi.advanceTimersByTime(1500));
    const sheet = surface() as HTMLElement;
    pull(sheet, innerHeight * 0.6);
    fireEvent.touchEnd(sheet);
    expect(onClose).toHaveBeenCalledOnce();
    act(() => vi.advanceTimersByTime(1500));
    expect(surface()).toBe(sheet);
    expect(sheet.style.transform).toBe('');
    expect(sheet.textContent).toContain('Share chat');
});
