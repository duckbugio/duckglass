import {type RefObject, useCallback, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {
    type MountOptions,
    type TextAreaModel,
    type TextGhost,
    focusElement,
    focusNavigationItem,
} from '@duckbugio/glass-native';
import {createNativeSearchRevision} from '../page/SearchField/nativeSearchRevision';
import {useNativeGlassId} from './useNativeGlassId';
import {useNativeGlassSurface} from './useNativeGlassSurface';

const ITEM_ID = 'text';

export type NativeTextAreaOptions = {
    label: string;
    placeholder: string;
    value: string;
    onUpdate: (value: string) => void;
    /** The height of one line and the height past which the text scrolls, in CSS pixels. */
    minHeight: number;
    maxHeight: number;
    /** Takes no edits, as while a draft is being sent; the keyboard stays. */
    disabled?: boolean;
    /** SF Symbol drawn over the page's own control at the trailing end, which keeps its touches. */
    accessorySymbol?: string;
    /** Words being dictated, dimmed at an offset; never part of the value. */
    ghost?: TextGhost;
    onGhostPress?: () => void;
    /** Out of sight, still editing, so the keyboard stays up. */
    concealed?: boolean;
    onFocusChange?: (focused: boolean) => void;
    /** The caret moved: read it with `caret()`. */
    onSelect?: () => void;
    onPasteFiles?: (files: File[]) => void;
    enabled?: boolean;
};

const fileOf = ({type, data}: {type: string; data: string}, index: number) => {
    const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
    return new File([bytes], `image-${index + 1}.${type.split('/')[1] ?? 'png'}`, {type});
};

/** What the field reports back, kept outside React: a caret moves far more often than it matters. */
const createFieldState = (initial: string) => {
    let focused = false;
    let caret = initial.length;
    // Where the caret goes with the value the page is about to write.
    let placed: {at: number; value: string} | null = null;
    return {
        revisions: createNativeSearchRevision(initial),
        setFocused(next: boolean) {
            focused = next;
        },
        moveCaret(at: number) {
            caret = at;
        },
        typed(at: number) {
            caret = at;
            placed = null;
        },
        place(at: number, value: string) {
            caret = at;
            placed = {at, value};
        },
        caret: () => (focused ? caret : null),
        placedIn: (value: string) => (placed?.value === value ? placed.at : undefined),
    };
};
type FieldState = ReturnType<typeof createFieldState>;

/** The model is rebuilt only for what it shows; `ghost` arrives as a new object each render. */
function useTextModel(options: NativeTextAreaOptions, state: FieldState): TextAreaModel {
    const {value, placeholder, minHeight, maxHeight, accessorySymbol, concealed} = options;
    const {text: words, at = 0, pulsing} = options.ghost ?? {};
    const acceptsFiles = Boolean(options.onPasteFiles);
    return useMemo(
        () => ({
            value,
            revision: state.revisions.resolve(value),
            caret: state.placedIn(value),
            ghost: words ? {text: words, at, pulsing} : undefined,
            ...{placeholder, minHeight, maxHeight, accessorySymbol, acceptsFiles, concealed},
        }),
        [
            state,
            value,
            placeholder,
            minHeight,
            maxHeight,
            accessorySymbol,
            words,
            at,
            pulsing,
            acceptsFiles,
            concealed,
        ],
    );
}

const handlersOf = (
    latest: RefObject<NativeTextAreaOptions>,
    state: FieldState,
    setHeight: (height: number) => void,
) =>
    ({
        onAction: () => undefined,
        onTextChange: (event) => {
            if (!state.revisions.record(event)) return;
            state.typed(event.start);
            latest.current.onSelect?.();
            latest.current.onUpdate(event.value);
        },
        onTextSelection: (event) => {
            state.moveCaret(event.start);
            latest.current.onSelect?.();
        },
        onTextFocusChange: (event) => {
            state.setFocused(event.focused);
            latest.current.onFocusChange?.(event.focused);
        },
        onTextHeight: (event) => setHeight(event.height),
        onTextPaste: (event) => latest.current.onPasteFiles?.(event.files.map(fileOf)),
        onTextGhostPress: () => latest.current.onGhostPress?.(),
    }) satisfies Partial<MountOptions>;

/**
 * Draws a page's `<textarea>` as UIKit's own multiline field on system glass, where the shell can
 * (iOS 26 and later). The element stays mounted as the fallback and as the layout: it gives the
 * width and the bottom edge, takes the native `height`, and is hidden and inert while `active`.
 * Put `data-native-keyboard-gap` on the composer around it: everything native inside then rides
 * the keyboard together.
 */
export function useNativeTextArea(
    anchor: RefObject<HTMLTextAreaElement | null>,
    options: NativeTextAreaOptions,
) {
    const id = useNativeGlassId();
    const latest = useRef(options);
    latest.current = options;
    const [state] = useState(() => createFieldState(options.value));
    const [height, setHeight] = useState<number | null>(null);
    const {label, disabled} = options;
    const textArea = useTextModel(options, state);
    const configuration = useMemo(
        (): MountOptions => ({
            id,
            presentation: 'textArea',
            items: [{id: ITEM_ID, title: label, symbol: '', disabled, textArea}],
            ...handlersOf(latest, state, setHeight),
        }),
        [id, label, disabled, textArea, state],
    );
    const active = useNativeGlassSurface(anchor, configuration, options.enabled);
    const focusNative = useCallback(() => focusNavigationItem(id, ITEM_ID), [id]);
    // The page's element was focused before the native one was ready: the keyboard moves over.
    const wanted = useRef(false);
    useLayoutEffect(() => {
        if (!active) {
            state.setFocused(false);
            return;
        }
        if (wanted.current || anchor.current?.matches(':focus'))
            focusNative().catch(() => undefined);
        wanted.current = false;
    }, [active, focusNative, anchor, state]);
    const focus = useCallback(() => {
        if (active) return focusNative();
        wanted.current = true;
        return focusElement(anchor.current?.id ?? '');
    }, [active, focusNative, anchor]);
    return {
        active,
        /** The native field's height while it stands in for the element. */
        height: active ? height : null,
        focus,
        /** The caret of the editing field, else null. */
        caret: state.caret,
        /** Where the caret goes with the value the page writes next. */
        placeCaret: state.place,
        /** For the element: found by the bridge, out of reach while the native field is shown. */
        controlProps: {
            'data-native-glass-item': ITEM_ID,
            'aria-hidden': active || undefined,
            inert: active || undefined,
        },
    };
}
