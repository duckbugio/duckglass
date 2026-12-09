import {useEffect, useState} from 'react';
import {getCapabilities} from '@duckbugio/glass-native';
import {isTauriShell} from '../platform/isTauriShell';

// Known once the bridge answers, so a later mount (a dialog opened at once) starts with it.
let known = false;

/** Whether the shell presents system alerts and action sheets (`presentSheet`), per its bridge. */
export function useNativeSheetSupport(enabled = true) {
    const [supported, setSupported] = useState(known);
    useEffect(() => {
        if (!enabled || !isTauriShell()) return undefined;
        let mounted = true;
        getCapabilities()
            .then(({sheets}) => {
                known = sheets === true;
                if (mounted) setSupported(known);
            })
            .catch(() => undefined);
        return () => {
            mounted = false;
        };
    }, [enabled]);
    return enabled && supported;
}
