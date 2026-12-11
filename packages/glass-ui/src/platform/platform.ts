import {isTauriShell} from './isTauriShell';
import type {Platform} from './types';
import {tauriPlatform, tauriPlatformVersion} from './buildEnv';

// The Tauri 2 is built-time env (see vite.config.ts envPrefix='TAURI_ENV_'):
//   TAURI_ENV_PLATFORM = darwin | windows | linux | ios | android
//   TAURI_ENV_PLATFORM_VERSION = os version string
// On the web, these variables are undefined.

export function detectPlatform(): Platform {
    if (isTauriShell()) {
        switch (tauriPlatform()) {
            case 'darwin':
                return 'macos';
            case 'windows':
                return 'windows';
            case 'linux':
                return 'linux';
            case 'ios':
                return 'ios';
            case 'android':
                return 'android';
            default:
                return 'unknown';
        }
    }

    const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
    if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    return 'web';
}

export function getTauriPlatformVersion(): string | undefined {
    return tauriPlatformVersion();
}

export function isIPhone(): boolean {
    return typeof navigator !== 'undefined' && /iPhone/i.test(navigator.userAgent);
}

export function isIPad(): boolean {
    if (typeof navigator === 'undefined') return false;
    // iPadOS may use the desktop Safari user agent, including in a narrow window.
    return (
        /iPad/i.test(navigator.userAgent) ||
        (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
    );
}
