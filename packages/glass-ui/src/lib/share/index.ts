import {getCapabilities, share as nativeShare} from '@duckbugio/glass-native';
import {isTauriShell} from '../../platform/isTauriShell';
import {copyToClipboard} from '../clipboard';

/** How a share ended: the system sheet sent it, the link was copied instead, or it was dismissed. */
export type ShareResult = 'shared' | 'copied' | 'cancelled';

export type ShareOptions = {
    /** The address to share; a relative one is resolved against the page. */
    url: string;
    title?: string;
    /** The control that asked: the popover's anchor on iPad and macOS. */
    anchor?: Element | null;
};

const isWeb = (url: string) => /^https?:\/\//.test(url);

async function shareNatively(url: string, title: string | undefined, anchor?: Element | null) {
    if (!isTauriShell() || !isWeb(url)) return undefined;
    try {
        if (!(await getCapabilities()).share) return undefined;
        return await nativeShare(
            {url, title, anchor: anchor?.getBoundingClientRect()},
            anchor?.ownerDocument ?? document,
        );
    } catch {
        return undefined;
    }
}

async function shareOnTheWeb(url: string, title: string | undefined) {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return undefined;
    try {
        await navigator.share(title ? {url, title} : {url});
        return 'shared' as const;
    } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return 'cancelled' as const;
        return undefined;
    }
}

/**
 * Shares a link the way the device does: the system share sheet in the native shells
 * (UIActivityViewController, the macOS sharing picker), the Web Share API in a browser that has
 * it, and the clipboard everywhere else. The caller says what happened by the result (a toast
 * "Link copied" for `copied`); a page never branches on the platform.
 */
export async function share({url, title, anchor}: ShareOptions): Promise<ShareResult> {
    const absolute = typeof location === 'undefined' ? url : new URL(url, location.href).toString();
    const result =
        (await shareNatively(absolute, title, anchor)) ?? (await shareOnTheWeb(absolute, title));
    if (result) return result;
    await copyToClipboard(absolute);
    return 'copied';
}
