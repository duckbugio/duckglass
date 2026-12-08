import {isElement} from '../lib/dom/guards';
// Completed activations provide feedback; a touch may still become a scroll or swipe.

import {
    hapticImpact,
    hapticNotification,
    hapticSelection,
    isHapticsEnabled,
    prewarmHapticsModule,
} from './haptics';

type HapticIntent =
    | 'selection'
    | 'light'
    | 'medium'
    | 'heavy'
    | 'soft'
    | 'rigid'
    | 'success'
    | 'warning'
    | 'error'
    | 'off';

const TAPPABLE_SELECTOR = [
    'button',
    'a[href]',
    'summary',
    '[role="button"]',
    '[role="tab"]',
    '[role="menuitem"]',
    '[role="menuitemcheckbox"]',
    '[role="menuitemradio"]',
    '[role="option"]',
    '[role="switch"]',
    '[role="checkbox"]',
    '[role="radio"]',
    '[role="link"]',
    'input[type="checkbox"]',
    'input[type="radio"]',
    '[data-haptic]',
].join(',');

function isDisabled(el: Element): boolean {
    if (el.getAttribute('aria-disabled') === 'true') return true;
    if ('disabled' in el && (el as HTMLButtonElement).disabled) return true;
    return false;
}

function resolveIntent(el: Element): HapticIntent {
    const raw = el.getAttribute('data-haptic');
    if (raw === 'off' || raw === 'none' || raw === 'false') return 'off';
    if (raw) {
        const normalized = raw.toLowerCase() as HapticIntent;
        if (
            normalized === 'selection' ||
            normalized === 'light' ||
            normalized === 'medium' ||
            normalized === 'heavy' ||
            normalized === 'soft' ||
            normalized === 'rigid' ||
            normalized === 'success' ||
            normalized === 'warning' ||
            normalized === 'error'
        ) {
            return normalized;
        }
    }
    return 'selection';
}

function trigger(intent: HapticIntent): void {
    switch (intent) {
        case 'off':
            return;
        case 'selection':
            hapticSelection();
            return;
        case 'success':
        case 'warning':
        case 'error':
            hapticNotification(intent);
            return;
        default:
            hapticImpact(intent);
    }
}

function processEvent(target: EventTarget | null): void {
    if (!isElement(target)) return;

    const tappable = target.closest(TAPPABLE_SELECTOR);
    if (!tappable) return;
    if (isDisabled(tappable)) return;

    const off = target.closest('[data-haptic="off"],[data-haptic="none"],[data-haptic="false"]');
    if (off?.contains(tappable)) return;

    const intent = resolveIntent(tappable);
    trigger(intent);
}

function onClick(event: MouseEvent): void {
    if (event.button === 0) processEvent(event.target);
}

let attached = false;

export function installGlobalHapticsListener(): () => void {
    if (!isHapticsEnabled()) {
        return () => {};
    }
    if (attached) return () => {};
    attached = true;
    document.addEventListener('click', onClick, {capture: true, passive: true});
    prewarmHapticsModule();
    return () => {
        document.removeEventListener('click', onClick, {capture: true});
        attached = false;
    };
}
