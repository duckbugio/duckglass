import {type ReactNode} from 'react';
import './ShortcutHint.scss';

type ShortcutKey = 'mod' | 'alt' | 'shift' | 'B';

const isAppleKeyboard = (): boolean => {
    if (typeof navigator === 'undefined') return true;
    return /Mac|iPhone|iPad|iPod/i.test(`${navigator.platform} ${navigator.userAgent}`);
};

const displayKey = (key: ShortcutKey, apple: boolean): string => {
    if (key === 'mod') return apple ? '⌘' : 'Ctrl';
    if (key === 'alt') return apple ? '⌥' : 'Alt';
    if (key === 'shift') return apple ? '⇧' : 'Shift';
    return key.toUpperCase();
};

export const getAriaKeyShortcut = (keys: readonly ShortcutKey[]): string =>
    keys
        .map((key) => {
            if (key === 'mod') return isAppleKeyboard() ? 'Meta' : 'Control';
            if (key === 'alt') return 'Alt';
            if (key === 'shift') return 'Shift';
            return key.toUpperCase();
        })
        .join('+');

export const getShortcutLabel = (keys: readonly ShortcutKey[]): string => {
    const apple = isAppleKeyboard();
    return keys.map((key) => displayKey(key, apple)).join(apple ? '' : '+');
};

export const ShortcutHint = ({
    children,
    keys,
}: {
    children: ReactNode;
    keys: readonly ShortcutKey[];
}) => {
    const label = getShortcutLabel(keys);

    return (
        <span className="dg-shortcut-hint">
            <span>{children}</span>
            <kbd className="dg-shortcut-hint__keys">{label}</kbd>
        </span>
    );
};
