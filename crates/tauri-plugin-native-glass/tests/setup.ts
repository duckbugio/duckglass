// jsdom ships no ResizeObserver; the mount adapter creates one unconditionally. A no-op stub is
// enough here: unit tests drive geometry explicitly and never measure layout.
if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
}
