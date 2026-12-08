// Haptic feedback facade. Active only in iOS/Android Tauri builds.
// Available via native UIImpactFeedbackGenerator / Vibrator API
// tauri-plugin-haptics. On desktop Tauri/web, all functions are no-op.
//
// All fire-and-forget calls: Errors are drowned out to tactile response
// I've never broken UX. Additional rattle protection is a throttle 30ms.
//
// Diagnostics: status and any errors native invoke printed through
// `console.warn('[haptics] ...')` - Open Safari Web Inspector / chrome://inspect
// To understand why it doesn't taptitis, without having to pull the variables with your hands.

import type * as TauriHapticsModule from '@tauri-apps/plugin-haptics';
import {isTauriShell} from '../platform/isTauriShell';
import {type Platform, detectPlatform} from '../platform/index';

export type HapticImpact = 'light' | 'medium' | 'heavy' | 'soft' | 'rigid';
export type HapticNotification = 'success' | 'warning' | 'error';

type HapticsModule = typeof TauriHapticsModule;
type HapticResult = {status: 'ok'; data: unknown} | {status: 'error'; error: unknown};

const THROTTLE_MS = 30;

const PLATFORM: Platform = detectPlatform();
const HAPTICS_ENABLED: boolean = isTauriShell() && (PLATFORM === 'ios' || PLATFORM === 'android');

let modulePromise: Promise<HapticsModule | null> | null = null;
let lastTriggerAt = 0;

function loadModule(): Promise<HapticsModule | null> {
    if (!HAPTICS_ENABLED) return Promise.resolve(null);
    modulePromise ??= import('@tauri-apps/plugin-haptics').then(
        (mod) => mod,
        (err: unknown) => {
            reportError(err);
            return null;
        },
    );
    return modulePromise;
}

function shouldThrottle(): boolean {
    const now = performance.now();
    if (now - lastTriggerAt < THROTTLE_MS) return true;
    lastTriggerAt = now;
    return false;
}

async function invokeAndLog(
    label: string,
    invoke: (mod: HapticsModule) => Promise<HapticResult>,
): Promise<void> {
    const mod = await loadModule();
    if (!mod) return;
    try {
        const result = await invoke(mod);
        if (result.status !== 'ok')
            reportError(new Error(`haptics: ${label}`, {cause: result.error}));
    } catch (err: unknown) {
        reportError(new Error(`haptics: ${label}`, {cause: err}));
    }
}

function fire(label: string, invoke: (mod: HapticsModule) => Promise<HapticResult>): void {
    if (!HAPTICS_ENABLED) return;
    if (shouldThrottle()) return;
    invokeAndLog(label, invoke).catch(() => {
        // UseAndLog is already logging and swallowing; this catch is for no-floating-promises.
    });
}

export function hapticSelection(): void {
    fire('selection', (mod) => mod.selectionFeedback());
}

export function hapticImpact(style: HapticImpact = 'light'): void {
    fire(`impact:${style}`, (mod) => mod.impactFeedback(style));
}

export function hapticNotification(type: HapticNotification): void {
    fire(`notification:${type}`, (mod) => mod.notificationFeedback(type));
}

export function isHapticsEnabled(): boolean {
    return HAPTICS_ENABLED;
}

// Warm-up module: launches a dynamic import plugin without triggering
// Real pointerdown didn’t wait for the JS-chunk to load and wasn’t late with the tactile
// There's no haptic here, it would look like a false one.
// activate immediately after the start of the application.
export function prewarmHapticsModule(): void {
    if (!HAPTICS_ENABLED) return;
    loadModule().catch(() => {
        // LoadModule logs itself – this catch is only for no-floating-promises.
    });
}
