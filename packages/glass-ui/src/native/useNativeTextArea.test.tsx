import {act, fireEvent, render, screen} from '@testing-library/react';
import type {MountOptions} from '@duckbugio/glass-native';
import {useRef} from 'react';
import {beforeEach, expect, it, vi} from 'vitest';
import {useNativeKeyboardKeeper} from './useNativeKeyboardKeeper';
import {type NativeTextAreaOptions, useNativeTextArea} from './useNativeTextArea';

const native = vi.hoisted(() => ({
    mount: vi.fn<(anchor: unknown, options: MountOptions, enabled?: boolean) => boolean>(),
    focusElement: vi.fn(async () => undefined),
    focusNavigationItem: vi.fn(async () => undefined),
}));
vi.mock('./useNativeGlassSurface', () => ({useNativeGlassSurface: native.mount}));
vi.mock('@duckbugio/glass-native', async (load) => ({
    ...(await load<object>()),
    focusElement: native.focusElement,
    focusNavigationItem: native.focusNavigationItem,
}));

let field: ReturnType<typeof useNativeTextArea>;
const pressed = vi.fn();
const Composer = (props: Partial<NativeTextAreaOptions>) => {
    const composer = useRef<HTMLDivElement>(null);
    const anchor = useRef<HTMLTextAreaElement>(null);
    field = useNativeTextArea(anchor, {
        label: 'Message',
        placeholder: 'Ask',
        value: '',
        onUpdate: () => undefined,
        minHeight: 40,
        maxHeight: 150,
        ...props,
    });
    useNativeKeyboardKeeper(composer, field);
    return (
        <div ref={composer}>
            <textarea ref={anchor} id="message" {...field.controlProps} readOnly />
            <button type="button" onClick={pressed}>
                Remove
            </button>
            <button type="button" data-pointer-press="" onClick={pressed}>
                Microphone
            </button>
        </div>
    );
};
const options = () => native.mount.mock.lastCall?.[1] as MountOptions;
const model = () => options().items[0]?.textArea;
const target = () => ({surfaceId: options().id, itemId: 'text'});

beforeEach(() => {
    vi.clearAllMocks();
    native.mount.mockReturnValue(true);
});

it('echoes native typing by its revision and lets the page replace the text', () => {
    const onUpdate = vi.fn();
    const {rerender} = render(<Composer onUpdate={onUpdate} />);
    expect(options().presentation).toBe('textArea');
    act(() => options().onTextChange?.({...target(), value: 'Hello', revision: 5, start: 5}));
    act(() => options().onTextChange?.({...target(), value: 'He', revision: 2, start: 2}));
    expect(onUpdate.mock.calls).toEqual([['Hello']]);
    rerender(<Composer onUpdate={onUpdate} value="Hello" />);
    expect(model()).toMatchObject({value: 'Hello', revision: 5});
    // A sent draft is the page's own change: it outranks what was typed.
    rerender(<Composer onUpdate={onUpdate} value="" />);
    expect(model()).toMatchObject({value: '', revision: 6});
});

it('knows the caret only while editing and places it with the value written next', () => {
    const onSelect = vi.fn();
    const {rerender} = render(<Composer value="one two" onSelect={onSelect} />);
    expect(field.caret()).toBeNull();
    act(() => options().onTextFocusChange?.({...target(), focused: true}));
    act(() => options().onTextSelection?.({...target(), start: 3, end: 3}));
    expect(onSelect).toHaveBeenCalledOnce();
    expect(field.caret()).toBe(3);
    field.placeCaret(9, 'one and two');
    expect(model()?.caret).toBeUndefined();
    rerender(<Composer value="one and two" onSelect={onSelect} />);
    expect(model()).toMatchObject({value: 'one and two', caret: 9});
    act(() => options().onTextFocusChange?.({...target(), focused: false}));
    expect(field.caret()).toBeNull();
});

it('hands pasted images over as files and reports a press on the dictated words', () => {
    const onPasteFiles = vi.fn<(files: File[]) => void>();
    const onGhostPress = vi.fn();
    render(<Composer {...{onPasteFiles, onGhostPress}} ghost={{text: ' said', at: 0}} />);
    expect(model()).toMatchObject({acceptsFiles: true, ghost: {text: ' said', at: 0}});
    options().onTextPaste?.({...target(), files: [{type: 'image/png', data: btoa('png')}]});
    const [file] = onPasteFiles.mock.lastCall?.[0] ?? [];
    expect(file).toMatchObject({name: 'image-1.png', type: 'image/png', size: 3});
    options().onTextGhostPress?.(target());
    expect(onGhostPress).toHaveBeenCalledOnce();
});

it('moves the focus asked for before the native field was ready over to it', async () => {
    native.mount.mockReturnValue(false);
    const {rerender} = render(<Composer />);
    expect(screen.getByRole('textbox')).not.toHaveAttribute('inert');
    await field.focus();
    expect(native.focusElement).toHaveBeenCalledExactlyOnceWith('message');
    native.mount.mockReturnValue(true);
    rerender(<Composer />);
    expect(native.focusNavigationItem).toHaveBeenCalledExactlyOnceWith(options().id, 'text');
    expect(screen.queryByRole('textbox')).toBeNull();
});

it('answers presses on the buttons around an editing field without WebKit taking its keyboard', () => {
    render(<Composer />);
    const button = screen.getByRole('button', {name: 'Remove'});
    document.elementFromPoint = () => button;
    const press = (element: HTMLElement) => {
        const allowed = fireEvent.touchStart(element);
        fireEvent.touchEnd(element, {changedTouches: [{clientX: 1, clientY: 1}]});
        return allowed;
    };
    expect(press(button)).toBe(true);
    expect(pressed).not.toHaveBeenCalled();
    act(() => options().onTextFocusChange?.({...target(), focused: true}));
    expect(press(button)).toBe(false);
    expect(pressed).toHaveBeenCalledOnce();
    expect(press(screen.getByRole('button', {name: 'Microphone'}))).toBe(false);
    expect(pressed).toHaveBeenCalledOnce();
});
