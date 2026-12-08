import {type FC, useEffect, useRef, useState} from 'react';
import {TextInput, type TextInputProps} from '../../core';

import {useDebouncedValue} from '../../lib/useDebouncedValue';

const DEFAULT_DELAY_MS = 300;

type DebouncedTextInputProps = Omit<TextInputProps, 'value' | 'onChange' | 'onUpdate'> & {
    /** External / "committed" value (e.g. comes from URL or filter state). */
    value: string;
    /** Called with the debounced value when input stops changing for `delayMs`. */
    onCommit: (value: string) => void;
    /** Debounce delay; default 300 ms. Set 0 to disable (commit on every keystroke). */
    delayMs?: number;
};

/**
 * Free-form text input that debounces commits to its parent.
 *
 * Local state is the source of truth while the user types; we mirror updates back
 * to `onCommit` only after `delayMs` of stability so each keystroke does not
 * trigger a network request.
 *
 * The component also resyncs from the external `value` prop (e.g. when URL
 * parameters change or a "Reset filters" button fires) — this keeps the input
 * in sync with controlled state without dropping the user's in-flight edit.
 */
export const DebouncedTextInput: FC<DebouncedTextInputProps> = ({
    value,
    onCommit,
    delayMs = DEFAULT_DELAY_MS,
    ...rest
}) => {
    const [local, setLocal] = useState(value);
    const lastCommittedRef = useRef(value);

    // Keep local in sync with external commits ("Reset filters" / URL change),
    // but only when the change came from outside (not from our own debounced commit).
    useEffect(() => {
        if (value !== lastCommittedRef.current) {
            setLocal(value);
            lastCommittedRef.current = value;
        }
    }, [value]);

    const debounced = useDebouncedValue(local, delayMs);

    useEffect(() => {
        if (debounced === lastCommittedRef.current) return;
        lastCommittedRef.current = debounced;
        onCommit(debounced);
    }, [debounced, onCommit]);

    return <TextInput {...rest} value={local} onUpdate={setLocal} />;
};
