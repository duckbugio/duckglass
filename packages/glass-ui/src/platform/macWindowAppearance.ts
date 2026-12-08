import {isTauriShell} from './isTauriShell';
import type {ThemePreference} from '../appearance/index';
import {detectPlatform} from './platform';

/** Match the native window's fallback canvas to the app without overriding automatic themes. */
export async function syncMacWindowAppearance(theme: string, preference: ThemePreference) {
    if (!isTauriShell() || detectPlatform() !== 'macos') return;
    const {getCurrentWindow} = await import('@tauri-apps/api/window');
    const nativeWindow = getCurrentWindow();
    const dark = theme === 'dark';
    const color =
        getComputedStyle(document.body).getPropertyValue('--dg-surface-solid').trim() ||
        (dark ? '#2c2a33' : '#fff');
    const nativeTheme = preference === 'system' ? null : preference;
    await Promise.all([nativeWindow.setTheme(nativeTheme), nativeWindow.setBackgroundColor(color)]);
}

export const installMacTitlebarBehavior = () => {
    if (!isTauriShell() || detectPlatform() !== 'macos') return undefined;
    let disposed = false;
    let revision = 0;
    let unlisten: (() => void) | undefined;
    const root = document.documentElement;
    const property = '--dg-native-macos-content-top-inset';
    import('@tauri-apps/api/window')
        .then(async ({getCurrentWindow}) => {
            if (disposed) return;
            const nativeWindow = getCurrentWindow();
            const update = async () => {
                const current = ++revision;
                const fullscreen = await nativeWindow.isFullscreen();
                if (!disposed && current === revision)
                    root.style.setProperty(property, fullscreen ? '0px' : '32px');
            };
            unlisten = await nativeWindow.onResized(() => {
                update().catch(reportError);
            });
            if (disposed) unlisten();
            else await update();
        })
        .catch(reportError);
    return () => {
        disposed = true;
        unlisten?.();
        root.style.removeProperty(property);
    };
};
