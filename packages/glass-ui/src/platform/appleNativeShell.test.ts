import {afterEach, describe, expect, it} from 'vitest';
import {installAppleNativeShellBehavior} from './appleNativeShell';

afterEach(() => {
    document.documentElement.className = '';
    document.body.className = '';
    document.body.replaceChildren();
});

const contextMenu = (element: Element): MouseEvent => {
    const event = new MouseEvent('contextmenu', {bubbles: true, cancelable: true});
    element.dispatchEvent(event);
    return event;
};

const keyDown = (key: string, metaKey = false): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', {bubbles: true, cancelable: true, key, metaKey});
    document.body.dispatchEvent(event);
    return event;
};

describe('installAppleNativeShellBehavior', () => {
    it('does not change the regular web client', () => {
        installAppleNativeShellBehavior({documentRef: document, platform: 'macos', tauri: false});

        expect(document.documentElement).not.toHaveClass('dg-native-shell_apple');
    });

    it.each(['ios', 'macos'] as const)(
        'suppresses browser context menus on %s while preserving useful text actions',
        (platform) => {
            const cleanup = installAppleNativeShellBehavior({
                documentRef: document,
                platform,
                tauri: true,
            });
            const surface = document.body.appendChild(document.createElement('div'));
            const input = document.body.appendChild(document.createElement('input'));
            const log = document.body.appendChild(document.createElement('pre'));

            expect(document.documentElement).toHaveClass(
                'dg-native-shell',
                'dg-native-shell_apple',
                `dg-native-shell_${platform}`,
            );
            expect(contextMenu(surface).defaultPrevented).toBe(true);
            expect(contextMenu(input).defaultPrevented).toBe(false);
            expect(contextMenu(log).defaultPrevented).toBe(false);
            expect(keyDown('r', true).defaultPrevented).toBe(true);
            expect(keyDown('c', true).defaultPrevented).toBe(false);

            const link = document.body.appendChild(document.createElement('a'));
            link.href = '/projects';
            const middleClick = new MouseEvent('auxclick', {
                bubbles: true,
                button: 1,
                cancelable: true,
            });
            link.dispatchEvent(middleClick);
            expect(middleClick.defaultPrevented).toBe(true);

            cleanup();
            expect(contextMenu(surface).defaultPrevented).toBe(false);
        },
    );
});
