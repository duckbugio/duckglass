import {useEffect, useState} from 'react';

/**
 * How long a page or its data may load before the screen says it failed: past it the endless
 * loading state gives way to `DataFetchError` with Retry. The app's splash keeps its own 30 s
 * (`AppStartupBoundary`).
 */
export const LOAD_TIMEOUT_MS = 20_000;

/** Whether a load that is still going has been going for longer than `ms`. */
export function useLoadTimedOut(loading = true, ms = LOAD_TIMEOUT_MS) {
    const [timedOut, setTimedOut] = useState(false);
    useEffect(() => {
        setTimedOut(false);
        if (!loading) return undefined;
        const timer = window.setTimeout(() => setTimedOut(true), ms);
        return () => window.clearTimeout(timer);
    }, [loading, ms]);
    return loading && timedOut;
}
