import {detectPlatform, getTauriPlatformVersion} from './platform';
import type {DeviceMeta, Platform} from './types';
import {appVersion} from './buildEnv';

function defaultDeviceName(platform: Platform, ua: string): string {
    const browser = detectBrowser(ua);
    switch (platform) {
        case 'ios':
            return 'iPhone / iPad';
        case 'android':
            return 'Android';
        case 'macos':
            return browser ? `${browser} on macOS` : 'macOS';
        case 'windows':
            return browser ? `${browser} on Windows` : 'Windows';
        case 'linux':
            return browser ? `${browser} on Linux` : 'Linux';
        case 'web':
            return browser ? `${browser} (web)` : 'Browser';
        default:
            return 'Unknown device';
    }
}

function detectBrowser(ua: string): string | undefined {
    if (!ua) return undefined;
    if (/Edg\//.test(ua)) return 'Edge';
    if (/OPR\/|Opera/.test(ua)) return 'Opera';
    if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) return 'Chrome';
    if (/Firefox\//.test(ua)) return 'Firefox';
    if (/Safari\//.test(ua)) return 'Safari';
    return undefined;
}

function osVersionFromUserAgent(platform: Platform, ua: string): string | undefined {
    if (!ua) return undefined;
    if (platform === 'ios') {
        const m = /OS (\d+[_.]\d+(?:[_.]\d+)?)/i.exec(ua);
        return m ? `iOS ${m[1].replace(/_/g, '.')}` : undefined;
    }
    if (platform === 'android') {
        const m = /Android (\d+(?:\.\d+)*)/i.exec(ua);
        return m ? `Android ${m[1]}` : undefined;
    }
    if (platform === 'macos') {
        const m = /Mac OS X (\d+[_.]\d+(?:[_.]\d+)?)/i.exec(ua);
        return m ? `macOS ${m[1].replace(/_/g, '.')}` : undefined;
    }
    if (platform === 'windows') {
        const m = /Windows NT (\d+\.\d+)/i.exec(ua);
        return m ? `Windows NT ${m[1]}` : undefined;
    }
    return undefined;
}

// Collects DeviceMeta for submission to /v1/login and for display in the session list.
//
// All sources are synchronous (env + navigator), without reference to native Tauri-API.
// So the call doesn't block the initAuth start chain. For PR-1, that's enough.
// In the following iterations, os_version for Tauri can be clarified by
// Native os-plugin.
export function buildDeviceMeta(): DeviceMeta {
    const platform = detectPlatform();
    const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
    const tauriOsVersion = getTauriPlatformVersion();
    return {
        platform,
        deviceName: defaultDeviceName(platform, ua),
        osVersion: tauriOsVersion ?? osVersionFromUserAgent(platform, ua),
        appVersion: appVersion(),
    };
}
