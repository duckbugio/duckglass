/** Acknowledge native edits by version; separate programmatic changes supersede pending echoes. */
export const createNativeSearchRevision = (initialValue: string) => {
    let value = initialValue;
    let revision = 0;
    let latest = 0;
    let pending: Array<{value: string; revision: number}> = [];
    return {
        record(event: {value: string; revision: number}) {
            if (event.revision < latest) return false;
            latest = event.revision;
            pending.push(event);
            return true;
        },
        resolve(next: string) {
            if (next === value) return revision;
            const echo = pending.findLast((event) => event.value === next);
            value = next;
            revision = echo?.revision ?? ++latest;
            pending = echo ? pending.filter((event) => event.revision > echo.revision) : [];
            return revision;
        },
    };
};
