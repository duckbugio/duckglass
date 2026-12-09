import {useEffect, useState} from 'react';
import {getCapabilities} from '@duckbugio/glass-native';
import {isTauriShell} from '../platform/isTauriShell';

/** Ask the native SDK; browser or OS version guesses cannot establish support. */
export function useNativeGlassSupport(enabled = true) {
    const [supported, setSupported] = useState(false);
    useEffect(() => {
        if (!enabled || !isTauriShell()) return undefined;
        let mounted = true;
        getCapabilities()
            .then(({available}) => {
                if (mounted) setSupported(available);
            })
            .catch(() => undefined);
        return () => {
            mounted = false;
        };
    }, [enabled]);
    return enabled && supported;
}
