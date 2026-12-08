import type {RefObject} from 'react';

export type NativeBackground = 'hidden' | 'visible' | 'dimmed';

export type Layer = {
    ref?: RefObject<HTMLElement | null>;
    anchor?: HTMLElement | null;
    modal: boolean;
    nativeBackground: NativeBackground;
    passive: boolean;
    notification: boolean;
    lockScroll: boolean;
    returnFocus: HTMLElement | null;
    lastFocused: Element | null;
    close: (restoreFocus?: boolean) => void;
};

export type OverlayOptions = {
    open: boolean;
    onClose: (restoreFocus?: boolean) => void;
    ref?: RefObject<HTMLElement | null>;
    modal?: boolean;
    nativeBackground?: NativeBackground;
    dismissible?: boolean;
    lockScroll?: boolean;
    autoFocus?: boolean;
    restoreFocus?: boolean | (() => boolean);
    returnFocusTarget?: HTMLElement | null;
    anchor?: HTMLElement | null;
    canCloseOnEscape?: () => boolean;
    passive?: boolean;
    notification?: boolean;
};
