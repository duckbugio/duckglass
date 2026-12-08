const getWindowNameMarker = (storageKey: string): string =>
    `__dg_reload_once__:${encodeURIComponent(storageKey)}__`;

const isMarkedInWindowName = (storageKey: string): boolean => {
    try {
        return window.name.includes(getWindowNameMarker(storageKey));
    } catch {
        return false;
    }
};

const markInWindowName = (storageKey: string): boolean => {
    try {
        const marker = getWindowNameMarker(storageKey);
        if (window.name.includes(marker)) return true;
        window.name = `${window.name}${marker}`;
        return window.name.includes(marker);
    } catch {
        return false;
    }
};

export const wasReloadedThisSession = (storageKey: string): boolean => {
    if (typeof window === 'undefined') return false;

    try {
        if (window.sessionStorage.getItem(storageKey) === '1') return true;
    } catch {
        // ignore
    }

    return isMarkedInWindowName(storageKey);
};

export const reloadOncePerSession = (storageKey: string): boolean => {
    if (typeof window === 'undefined') return false;

    if (wasReloadedThisSession(storageKey)) return false;

    // Prefer sessionStorage when available.
    try {
        window.sessionStorage.setItem(storageKey, '1');
        // In some environments setItem may be unreliable; reload only if marker is readable.
        if (window.sessionStorage.getItem(storageKey) !== '1') return false;
        return true;
    } catch {
        // fall back below
    }

    // Fallback marker for environments where storage is blocked/throws (private mode, policies, embedded).
    // Important: return `false` if we can't set a stable marker to avoid infinite reload loops.
    return markInWindowName(storageKey);
};
