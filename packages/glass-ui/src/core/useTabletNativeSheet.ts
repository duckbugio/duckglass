import {useEffect, useState} from 'react';
import {getCapabilities} from '@duckbugio/glass-native';

// The shell's answer does not change while the app runs.
let known: boolean | null = null;

/**
 * Whether a wide window of the native shell presents drawers as system sheets. The answer is
 * asked for as soon as the shell is known, not when the window first becomes wide: a foldable
 * that opens with a drawer up must keep its sheet instead of unmounting it while it asks.
 */
export const useTabletNativeSheet = (candidate: boolean, shell: boolean) => {
    const [available, setAvailable] = useState<boolean | null>(known);
    useEffect(() => {
        if (!shell || known !== null) return undefined;
        let active = true;
        getCapabilities()
            .then((caps) => {
                known = Boolean(caps.nativeSheets);
                if (active) setAvailable(known);
            })
            .catch(() => {
                if (active) setAvailable(false);
            });
        return () => {
            active = false;
        };
    }, [shell]);
    return candidate ? (known ?? available) : null;
};
