import {useEffect} from 'react';
import {isTauriShell} from '../platform/isTauriShell';
import {detectPlatform} from '../platform/platform';

type WakeLockSentinelLike = {release: () => Promise<void>};
type WakeLockLike = {request: (type: 'screen') => Promise<WakeLockSentinelLike>};

async function setNativeKeepAwake(command: string, active: boolean) {
    const {invoke} = await import('@tauri-apps/api/core');
    await invoke(command, {active});
}

/**
 * Keeps the screen on while `active`, as a calling app does during a call. In the iOS shell the
 * app's own Tauri command (`nativeCommand`, called with `{active}`) turns the idle timer off;
 * elsewhere, or without one, the Screen Wake Lock is taken and taken again when the page comes
 * back, since the browser drops it whenever the page is hidden.
 */
export function useKeepScreenAwake(
    active: boolean,
    {nativeCommand}: {nativeCommand?: string} = {},
): void {
    useEffect(() => {
        if (!active) return undefined;
        if (nativeCommand && isTauriShell() && detectPlatform() === 'ios') {
            setNativeKeepAwake(nativeCommand, true).catch(() => undefined);
            return () => {
                setNativeKeepAwake(nativeCommand, false).catch(() => undefined);
            };
        }
        const wakeLock = (navigator as Navigator & {wakeLock?: WakeLockLike}).wakeLock;
        if (!wakeLock) return undefined;
        let sentinel: WakeLockSentinelLike | null = null;
        let released = false;
        const acquire = () => {
            if (document.visibilityState !== 'visible') return;
            wakeLock
                .request('screen')
                .then((next) => {
                    if (released) next.release().catch(() => undefined);
                    else sentinel = next;
                })
                .catch(() => undefined);
        };
        acquire();
        document.addEventListener('visibilitychange', acquire);
        return () => {
            released = true;
            document.removeEventListener('visibilitychange', acquire);
            sentinel?.release().catch(() => undefined);
        };
    }, [active, nativeCommand]);
}
