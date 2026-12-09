import {render, screen} from '@testing-library/react';
import type {MountOptions} from '@duckbugio/glass-native';
import {expect, it, vi} from 'vitest';
import {NativeTextInput} from './NativeTextInput';

const native = vi.hoisted(() => ({
    sheet: false,
    mount: vi.fn<(anchor: unknown, options: MountOptions, enabled: boolean) => boolean>(),
}));
vi.mock('../native/NativePresentation', () => ({useNativeSheet: () => ({active: native.sheet})}));
vi.mock('../native/useNativeGlassSurface', () => ({useNativeGlassSurface: native.mount}));

it('keeps the web field until UIKit acknowledges and submits the latest native value', () => {
    native.mount.mockReturnValue(false);
    const onUpdate = vi.fn();
    const onSubmit = vi.fn();
    const field = () => (
        <NativeTextInput
            label="Shortcut name"
            placeholder="For example, Mine"
            value="Original"
            maxLength={80}
            onUpdate={onUpdate}
            onSubmit={onSubmit}
        />
    );
    const {rerender} = render(field());
    const input = screen.getByRole('textbox', {name: 'Shortcut name'});
    expect(input).toHaveValue('Original');
    expect(input).toHaveAttribute('maxlength', '80');
    expect(input).toHaveAttribute('placeholder', 'For example, Mine');
    expect(native.mount.mock.lastCall?.[2]).toBe(false);

    native.sheet = true;
    rerender(field());
    expect(native.mount.mock.lastCall?.[2]).toBe(true);
    expect(screen.getByRole('textbox', {name: 'Shortcut name'})).toBeVisible();
    const frame = input.closest('.dg-field');
    expect(frame).not.toHaveClass('dg-field--native-input');

    native.mount.mockReturnValue(true);
    rerender(field());
    expect(screen.queryByRole('textbox', {name: 'Shortcut name'})).toBeNull();
    expect(frame).toHaveClass('dg-field--native-input');
    const options = native.mount.mock.lastCall?.[1];
    expect(options).toMatchObject({
        presentation: 'textInput',
        items: [
            {
                id: 'text',
                title: 'Shortcut name',
                search: {value: 'Original', placeholder: 'For example, Mine', maxLength: 80},
            },
        ],
    });
    const target = {surfaceId: options?.id ?? '', itemId: 'text'};
    options?.onSearchChange?.({...target, value: 'Draft', revision: 2});
    options?.onSearchChange?.({...target, value: 'Outdated', revision: 1, submitted: true});
    options?.onSearchChange?.({...target, value: 'Final', revision: 3, submitted: true});
    expect(onUpdate.mock.calls).toEqual([['Draft'], ['Final']]);
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('Final');
});
