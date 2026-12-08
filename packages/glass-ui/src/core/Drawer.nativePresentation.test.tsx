import {act, cleanup, render, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {getCompactMediaQuery} from '../layout/breakpoints';
import {DetailSheet} from '../components/DetailSheet/DetailSheet';
import {Dialog, Drawer} from './overlays';

const sdk = vi.hoisted(() => ({
    getCapabilities: vi.fn(),
    acquirePresentation: vi.fn(),
    whenNativeIdle: vi.fn(),
}));
vi.mock('@tauri-apps/api/core', () => ({isTauri: () => true}));
vi.mock('@duckbug/glass-native', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ...sdk,
}));
vi.mock('../native/useNativeGlassActive', () => ({useNativeGlassActive: () => false}));
vi.mock('../native/useNativeGlassControl', () => ({useNativeGlassControl: () => ({})}));
let frame: HTMLIFrameElement;
let target: Document;

beforeEach(() => {
    frame = document.createElement('iframe');
    document.body.append(frame);
    const owner = frame.contentWindow as Window & typeof globalThis;
    target = owner.document;
    owner.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
    sdk.getCapabilities.mockReset().mockResolvedValue({presentations: true});
    sdk.whenNativeIdle.mockReset().mockResolvedValue(undefined);
    sdk.acquirePresentation.mockReset().mockResolvedValue({
        id: 'drawer-presentation',
        document: target,
        update: vi.fn().mockResolvedValue(undefined),
        show: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
    });
});
afterEach(() => {
    vi.unstubAllEnvs();
    cleanup();
    vi.restoreAllMocks();
    frame.remove();
});

it.each(['left', 'right'])(
    'routes the %s drawer to its presentation document',
    async (placement) => {
        render(
            <Drawer open placement={placement} onOpenChange={() => undefined}>
                Drawer content
            </Drawer>,
        );
        const owner = placement === 'left' ? document : target;
        await waitFor(() => expect(owner.querySelector('[role="dialog"]')).not.toBeNull());
        expect(sdk.acquirePresentation).toHaveBeenCalledTimes(placement === 'left' ? 0 : 1);
        const other = placement === 'left' ? target : document;
        expect(other.querySelector('[role="dialog"]')).toBeNull();
    },
);

it('uses a native large sheet for a supported iPad drawer', async () => {
    vi.stubEnv('TAURI_ENV_PLATFORM', 'ios');
    sdk.getCapabilities.mockResolvedValue({
        presentations: true,
        nativeSheets: true,
        platform: 'ios',
    });
    render(
        <Drawer open placement="right" onOpenChange={() => undefined}>
            Tablet content
        </Drawer>,
    );
    await waitFor(() =>
        expect(sdk.acquirePresentation).toHaveBeenCalledWith({
            sheet: {
                mode: 'large',
                expandable: false,
                dismissible: true,
                controlled: false,
            },
        }),
    );
    await waitFor(() => expect(target.querySelector('.dg-modal--native-sheet')).not.toBeNull());
    vi.unstubAllEnvs();
});

it('keeps the regular wide drawer if native sheet acquisition fails', async () => {
    vi.stubEnv('TAURI_ENV_PLATFORM', 'ios');
    sdk.getCapabilities.mockResolvedValue({
        presentations: true,
        nativeSheets: true,
        platform: 'ios',
    });
    sdk.acquirePresentation.mockRejectedValue(new Error('unavailable'));
    render(
        <Drawer open placement="right" onOpenChange={() => undefined}>
            Tablet content
        </Drawer>,
    );
    await waitFor(() => expect(document.querySelector('.dg-drawer-surface')).not.toBeNull());
    expect(document.querySelector('.dg-modal--native-sheet')).toBeNull();
    vi.unstubAllEnvs();
});

const exitCases = [
    {kind: 'dialog', reopened: false},
    {kind: 'dialog', reopened: true},
    {kind: 'phone', reopened: false},
    {kind: 'tablet', reopened: false},
];
it.each(exitCases)('reports $kind exit only while closed (reopened=$reopened)', async (test) => {
    const {kind, reopened} = test;
    vi.stubEnv('TAURI_ENV_PLATFORM', 'ios');
    const matchMedia = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
        ...matchMedia(query),
        matches: kind === 'phone' && query === getCompactMediaQuery(),
    }));
    sdk.getCapabilities.mockResolvedValue({
        presentations: true,
        nativeSheets: true,
        platform: 'ios',
    });
    const lease = {
        id: 'first',
        document: target,
        update: vi.fn().mockResolvedValue(undefined),
        show: vi.fn().mockResolvedValue(undefined),
        close: vi.fn(),
    };
    const successor = {
        ...lease,
        id: 'second',
        show: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
    };
    let finishClose: () => void = () => undefined;
    lease.close.mockImplementation(
        () =>
            new Promise<void>((resolve) => {
                finishClose = resolve;
            }),
    );
    sdk.acquirePresentation.mockResolvedValueOnce(lease).mockResolvedValueOnce(successor);
    const onClose = vi.fn();
    const onExited = vi.fn();
    const Sheet = kind === 'dialog' ? Dialog : DetailSheet;
    const view = (open: boolean) => (
        <Sheet open={open} title="Details" onClose={onClose} onExited={onExited} nativeDismissGuard>
            <input aria-label="Draft" defaultValue="Retained draft" />
        </Sheet>
    );
    const {rerender} = render(view(true));
    await waitFor(() => expect(lease.show).toHaveBeenCalledOnce());
    const input = target.querySelector('input');
    expect(input).not.toBeNull();

    act(() => {
        window.dispatchEvent(
            new CustomEvent('native-glass:dg-sheet-dismiss-requested', {detail: {id: lease.id}}),
        );
    });
    expect(onClose).toHaveBeenCalledOnce();
    expect(onExited).not.toHaveBeenCalled();
    expect(lease.close).not.toHaveBeenCalled();

    rerender(view(false));
    expect(lease.close).toHaveBeenCalledOnce();
    expect(target.querySelector('input')).toBe(input);
    expect(onExited).not.toHaveBeenCalled();

    if (reopened) rerender(view(true));
    await act(async () => finishClose());
    expect(onExited).toHaveBeenCalledTimes(reopened ? 0 : 1);
    if (reopened) {
        await waitFor(() => expect(successor.show).toHaveBeenCalledOnce());
        expect(target.querySelector('input')).not.toBeNull();
    } else expect(target.querySelector('input')).toBeNull();
});
