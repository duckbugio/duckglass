import {isTauriShell} from '../../platform/isTauriShell';
import {detectPlatform} from '../../platform/index';

/**
 * CopyToClipboard is a single point of copying text into a system buffer.
 *
 * Prefer modern async Clipboard API; if it is not available (insecure)
 * iframe without `allow="clipboard-write"`, old Safari
 * transparent fallback on legacy `document.execCommand('copy')`
 * hidden textarea.
 *
 * Throws Error at full file - caller usually shows toast.
 */
export const copyToClipboard = async (text: string): Promise<void> => {
    // 0. The Apple shells write through the system pasteboard: WebKit needs a user gesture
    // for the web API, and a native menu action or an awaited fetch has none.
    if (isTauriShell() && ['ios', 'macos'].includes(detectPlatform())) {
        const {invoke} = await import('@tauri-apps/api/core');
        await invoke('clipboard_write_text', {text});
        return;
    }
    // 1 Modern path - single source of truth for secure context.
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return;
        } catch {
            // Fall through to legacy fallback (some browser throw in iframe)
            // Even when the Clipboard API is available.
        }
    }

    // 2. Legacy fallback – works in iframe and non-secure contexts.
    // Textarea requirements for exec('copy') to work:
    //  - an element in the DOM (not detached),
    //  - selectable (NO display:none, NOT opacity:0 with display, NOT pointer-events:none)
    //  - focused → selected.
    // Maintain viewport through position:absolute + left:-9999px
    // Reception - visually invisible, but the browser considers it real selectable.
    if (typeof document === 'undefined') {
        throw new Error('clipboard: document is not available');
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'absolute';
    ta.style.top = '0';
    ta.style.left = '-9999px';
    // Save the focus of the active element to return it after copying
    // (focus-stealing on hidden textarea breaks keyboard-navigation in modals).
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const copyRoot = previouslyFocused?.closest('[role="dialog"]') ?? document.body;
    copyRoot.appendChild(ta);
    try {
        ta.focus({preventScroll: true});
        ta.select();
        ta.setSelectionRange(0, text.length);
        const ok = document.execCommand('copy');
        if (!ok) {
            throw new Error('clipboard: execCommand("copy") returned false');
        }
    } finally {
        ta.remove();
        if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
            previouslyFocused.focus({preventScroll: true});
        }
    }
};
