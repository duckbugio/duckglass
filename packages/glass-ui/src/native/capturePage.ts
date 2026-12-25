import {capture, getCapabilities} from '@duckbugio/glass-native';
import {isTauriShell} from '../platform/isTauriShell';

/**
 * A picture (JPEG) of the page or the native sheet the document belongs to, without system bars;
 * null where the shell cannot take one, a browser first of all.
 */
export async function capturePage(ownerDocument: Document): Promise<Blob | null> {
    if (!isTauriShell()) return null;
    try {
        if (!(await getCapabilities()).capture) return null;
        const data = await capture(ownerDocument);
        return new Blob([Uint8Array.from(atob(data), (char) => char.charCodeAt(0))], {
            type: 'image/jpeg',
        });
    } catch (error) {
        console.warn('Could not capture the page', error);
        return null;
    }
}
