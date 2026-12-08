import {useSyncExternalStore} from 'react';

// The signed-in state of the mock backend: `manifest.signedOut` reads it.

let signedIn = true;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
const changed = () => listeners.forEach((listener) => listener());

/** Hook of `signedOut.useSignedOut`. */
export const useSignedOut = (): boolean => !useSyncExternalStore(subscribe, () => signedIn);

export function signIn() {
    signedIn = true;
    changed();
}

export function signOut() {
    signedIn = false;
    changed();
}
