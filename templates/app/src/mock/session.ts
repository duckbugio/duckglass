import {useSyncExternalStore} from 'react';

// The signed-in person of the mock backend: `manifest.signedOut` and `account` read it, and
// every screen that names the person reads `useUser()`. A real app keeps these hooks over its
// session client.

export type User = {name: string; email: string};

let user: User | null = {name: 'Ada Lovelace', email: 'ada@example.com'};
/** The session is restored from storage at start, as a real client's would be. */
let restoring = true;
window.setTimeout(() => {
    restoring = false;
    changed();
}, 250);

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
function changed() {
    listeners.forEach((listener) => listener());
}

/** Hook of `signedOut.useSignedOut`. */
export const useSignedOut = (): boolean => useSyncExternalStore(subscribe, () => user) === null;

/** Hook of `signedOut.usePending`: the shell waits instead of showing the sign-in page. */
export const useSessionRestoring = (): boolean => useSyncExternalStore(subscribe, () => restoring);

/** The signed-in person (the account card, its page, the profile form). */
export const useUser = (): User =>
    useSyncExternalStore(subscribe, () => user) ?? {name: '', email: ''};

/** The mock accepts its one person with any password; anything else fails as a backend would. */
export const DEMO_EMAIL = 'ada@example.com';

export function signIn(email: string, password: string): Promise<void> {
    return new Promise((resolve, reject) => {
        window.setTimeout(() => {
            if (email.trim().toLowerCase() !== DEMO_EMAIL || !password) {
                reject(new Error('credentials'));
                return;
            }
            user = {name: 'Ada Lovelace', email: DEMO_EMAIL};
            changed();
            resolve();
        }, 350);
    });
}

export function signOut() {
    user = null;
    changed();
}

export function updateUser(next: User): Promise<User> {
    return new Promise((resolve) => {
        window.setTimeout(() => {
            user = next;
            changed();
            resolve(next);
        }, 350);
    });
}
