import {useMemo, useRef, useState} from 'react';
import type {MountOptions} from '@duckbug/glass-native';
import {useNativeSheet} from '../native/NativePresentation';
import {createNativeSearchRevision} from '../page/SearchField/nativeSearchRevision';
import {useNativeGlassId} from '../native/useNativeGlassId';
import {useNativeGlassSurface} from '../native/useNativeGlassSurface';
import {TextInput} from './fields';

type Props = {
    label: string;
    /** Required: an empty field always says what goes in it, or what an empty value means. */
    placeholder: string;
    value: string;
    onUpdate: (value: string) => void;
    onSubmit: (value: string) => void;
    maxLength: number;
    disabled?: boolean;
};

const ITEM_ID = 'text';

/**
 * A controlled single-line field with a UIKit editor inside a native sheet. It is the one
 * field of a short sheet whose title already names it ("Rename"), so the label is for
 * assistive technology only and the placeholder says what goes in (D-048).
 */
export function NativeTextInput({
    label,
    placeholder,
    value,
    onUpdate,
    onSubmit,
    maxLength,
    disabled,
}: Props) {
    const anchor = useRef<HTMLInputElement>(null);
    const id = useNativeGlassId();
    const {active: inNativeSheet} = useNativeSheet();
    const [revisions] = useState(() => createNativeSearchRevision(value));
    const configuration = useMemo(
        (): MountOptions => ({
            id,
            presentation: 'textInput',
            items: [
                {
                    id: ITEM_ID,
                    title: label,
                    symbol: '',
                    disabled,
                    search: {value, placeholder, maxLength, revision: revisions.resolve(value)},
                },
            ],
            onAction: () => undefined,
            onSearchChange: (event) => {
                if (!revisions.record(event)) return;
                onUpdate(event.value);
                if (event.submitted) onSubmit(event.value);
            },
        }),
        [id, label, placeholder, value, disabled, maxLength, revisions, onUpdate, onSubmit],
    );
    const active = useNativeGlassSurface(anchor, configuration, inNativeSheet);
    const controlProps = {
        'aria-label': label,
        'data-native-glass-item': ITEM_ID,
        'aria-hidden': active ? true : undefined,
        inert: active ? true : undefined,
        style: active ? {opacity: 0} : undefined,
    };
    return (
        <TextInput
            className={active ? 'dg-field--native-input' : undefined}
            placeholder={placeholder}
            value={value}
            onUpdate={onUpdate}
            maxLength={maxLength}
            disabled={disabled}
            controlRef={anchor}
            controlProps={controlProps}
        />
    );
}
