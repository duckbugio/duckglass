import {beforeEach, expect, it, vi} from 'vitest';
import {installMacTitlebarBehavior, syncMacWindowAppearance} from './macWindowAppearance';

const native = vi.hoisted(() => ({
    shell: false,
    platform: 'web',
    setTheme: vi.fn(),
    setBackgroundColor: vi.fn(),
    isFullscreen: vi.fn(),
    onResized: vi.fn(),
    unlisten: vi.fn(),
    resized: undefined as (() => void) | undefined,
}));
vi.mock('./isTauriShell', () => ({isTauriShell: () => native.shell}));
vi.mock('./platform', () => ({detectPlatform: () => native.platform}));
vi.mock('@tauri-apps/api/window', () => ({getCurrentWindow: () => native}));
beforeEach(() => {
    native.shell = false;
    native.platform = 'web';
    native.setTheme.mockReset().mockResolvedValue(undefined);
    native.setBackgroundColor.mockReset().mockResolvedValue(undefined);
    native.isFullscreen.mockReset().mockResolvedValue(false);
    native.unlisten.mockReset();
    native.resized = undefined;
    native.onResized.mockReset().mockImplementation(async (callback: () => void) => {
        native.resized = callback;
        return native.unlisten;
    });
    document.documentElement.style.removeProperty('--dg-native-macos-content-top-inset');
    document.body.style.removeProperty('--dg-surface-solid');
});

it('reserves the titlebar inside the viewport and releases it in fullscreen', async () => {
    native.shell = true;
    native.platform = 'macos';
    const cleanup = installMacTitlebarBehavior();
    const inset = () =>
        document.documentElement.style.getPropertyValue('--dg-native-macos-content-top-inset');
    await vi.waitFor(() => expect(inset()).toBe('32px'));
    native.isFullscreen.mockResolvedValue(true);
    native.resized?.();
    await vi.waitFor(() => expect(inset()).toBe('0px'));
    cleanup?.();
    expect(native.unlisten).toHaveBeenCalledOnce();
    expect(inset()).toBe('');
});

it('releases a pending resize subscription after unmount', async () => {
    native.shell = true;
    native.platform = 'macos';
    let finish: ((callback: () => void) => void) | undefined;
    native.onResized.mockImplementation(
        () =>
            new Promise<() => void>((resolve) => {
                finish = resolve;
            }),
    );
    const cleanup = installMacTitlebarBehavior();
    await vi.waitFor(() => expect(native.onResized).toHaveBeenCalledOnce());
    cleanup?.();
    finish?.(native.unlisten);
    await vi.waitFor(() => expect(native.unlisten).toHaveBeenCalledOnce());
    expect(native.isFullscreen).not.toHaveBeenCalled();
});

it.each(['web', 'ios', 'windows'])('preserves the %s client', async (platform) => {
    native.shell = platform !== 'web';
    native.platform = platform;
    await syncMacWindowAppearance('dark', 'dark');
    expect(native.setTheme).not.toHaveBeenCalled();
    expect(native.setBackgroundColor).not.toHaveBeenCalled();
});

it('matches the macOS system titlebar to the app surface and preserves automatic system theme updates', async () => {
    native.shell = true;
    native.platform = 'macos';
    document.body.style.setProperty('--dg-surface-solid', '#2c2a33');
    await syncMacWindowAppearance('dark', 'system');
    expect(native.setTheme).toHaveBeenLastCalledWith(null);
    expect(native.setBackgroundColor).toHaveBeenLastCalledWith('#2c2a33');
    await syncMacWindowAppearance('dark', 'dark');
    expect(native.setTheme).toHaveBeenLastCalledWith('dark');
});
