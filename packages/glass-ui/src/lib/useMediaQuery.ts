import {useMemo, useSyncExternalStore} from 'react';

type MediaStore = {
    subscribe: (listener: () => void) => () => void;
    snapshot: () => boolean;
};
const mediaStores = new Map<string, MediaStore>();
const serverSnapshot = () => false;

const createMediaStore = (query: string): MediaStore => {
    const listeners = new Set<() => void>();
    let media: MediaQueryList | undefined;
    const getMedia = () => {
        media ??= window.matchMedia(query);
        return media;
    };
    const publish = () => listeners.forEach((listener) => listener());
    return {
        snapshot: () => getMedia().matches,
        subscribe: (listener) => {
            listeners.add(listener);
            if (listeners.size === 1) getMedia().addEventListener('change', publish);
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                media?.removeEventListener('change', publish);
                // Recreate the native object on the next mount, not every render.
                media = undefined;
            };
        },
    };
};

/** Components sharing a breakpoint also share one native query and change listener. */
export function useMediaQuery(query: string): boolean {
    const store = useMemo(() => {
        let current = mediaStores.get(query);
        if (!current) {
            current = createMediaStore(query);
            mediaStores.set(query, current);
        }
        return current;
    }, [query]);
    return useSyncExternalStore(store.subscribe, store.snapshot, serverSnapshot);
}
