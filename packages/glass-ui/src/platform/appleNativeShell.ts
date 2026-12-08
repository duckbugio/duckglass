import {isElement} from '../lib/dom/guards';
import {isTauriShell} from './isTauriShell';
import {detectPlatform, isIPhone} from './platform';
import {installSideBar} from './sideBar';
import {installDynamicType} from './dynamicType';
import type {Platform} from './types';

const APPLE_PLATFORMS = new Set<Platform>(['ios', 'macos']);
const BROWSER_SHORTCUT_KEYS = new Set(['+', '-', '0', '=', 'p', 'r', 's', 'u']);
const TEXT_INTERACTION_SELECTOR = [
    'input',
    'textarea',
    "[contenteditable='true']",
    'pre',
    'code',
    "[data-native-selectable='true']",
    "[data-native-context-menu='allow']",
].join(',');

type InstallOptions = {
    documentRef?: Document;
    platform?: Platform;
    tauri?: boolean;
};

const allowsTextInteraction = (target: EventTarget | null): boolean =>
    isElement(target) && Boolean(target.closest(TEXT_INTERACTION_SELECTOR));

export const installAppleNativeShellBehavior = ({
    documentRef = typeof document === 'undefined' ? undefined : document,
    platform = detectPlatform(),
    tauri = isTauriShell(),
}: InstallOptions = {}): (() => void) => {
    if (!documentRef || !tauri || !APPLE_PLATFORMS.has(platform)) return () => undefined;

    const roots = [documentRef.documentElement, documentRef.body];
    const platformClass = `dg-native-shell_${platform}`;
    roots.forEach((root) =>
        root.classList.add('dg-native-shell', 'dg-native-shell_apple', platformClass),
    );

    const suppressBrowserContextMenu = (event: MouseEvent) => {
        if (!allowsTextInteraction(event.target)) event.preventDefault();
    };
    const suppressBrowserShortcut = (event: KeyboardEvent) => {
        const key = event.key.toLowerCase();
        if (key === 'f5' || ((event.metaKey || event.ctrlKey) && BROWSER_SHORTCUT_KEYS.has(key))) {
            event.preventDefault();
        }
    };
    const suppressAuxiliaryLinkNavigation = (event: MouseEvent) => {
        if (event.button === 1 && isElement(event.target) && event.target.closest('a[href]')) {
            event.preventDefault();
        }
    };
    const suppressUnhandledDrop = (event: DragEvent) => event.preventDefault();
    documentRef.addEventListener('contextmenu', suppressBrowserContextMenu, true);
    documentRef.addEventListener('keydown', suppressBrowserShortcut, true);
    documentRef.addEventListener('auxclick', suppressAuxiliaryLinkNavigation, true);
    documentRef.addEventListener('dragover', suppressUnhandledDrop);
    documentRef.addEventListener('drop', suppressUnhandledDrop);
    // Phone text follows the system text size, as in other iOS apps.
    const removeDynamicType = platform === 'ios' ? installDynamicType(documentRef) : undefined;
    const removeSideBar =
        platform === 'ios' && isIPhone() ? installSideBar(documentRef) : undefined;

    return () => {
        removeDynamicType?.();
        removeSideBar?.();
        documentRef.removeEventListener('contextmenu', suppressBrowserContextMenu, true);
        documentRef.removeEventListener('keydown', suppressBrowserShortcut, true);
        documentRef.removeEventListener('auxclick', suppressAuxiliaryLinkNavigation, true);
        documentRef.removeEventListener('dragover', suppressUnhandledDrop);
        documentRef.removeEventListener('drop', suppressUnhandledDrop);
        roots.forEach((root) =>
            root.classList.remove('dg-native-shell', 'dg-native-shell_apple', platformClass),
        );
    };
};
