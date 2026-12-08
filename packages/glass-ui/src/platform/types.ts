// Platform info – a single format for backend (sessions.platform / os_version / field)
// app_version) and for UI (device icons under Active Sessions).
//
// `platform` - Normalized enum, not raw navigator.userAgent: backend stores
// It's like an ENUM-like column and it sends back to /v1/me/sessions without any unnecessary normalization.

export type Platform = 'web' | 'ios' | 'android' | 'macos' | 'windows' | 'linux' | 'unknown';

export interface DeviceMeta {
    /** Normalized platform. Used for device icons and for group-by backend. */
    platform: Platform;
    /** The name of the device, as it is seen by the user in the list of sessions: "Chrome on macOS", "iPhone 15 Pro". */
    deviceName: string;
    /** OS version, e.g. "iOS 18.1.1", "macOS 15.0", "Windows 11". Optionally. */
    osVersion?: string;
    /** The version of our client application (VITE_APP_VERSION). */
    appVersion?: string;
}
