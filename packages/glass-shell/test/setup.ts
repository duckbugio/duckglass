import '@testing-library/jest-dom/vitest';

// JSDOM has no layout or scrolling implementation.
if (typeof Element.prototype.scrollIntoView !== 'function') {
    Element.prototype.scrollIntoView = () => {};
}
if (typeof Element.prototype.scrollTo !== 'function') {
    Element.prototype.scrollTo = () => {};
}

// JSDOM ships no matchMedia; media-aware hooks call it on mount. Tests switch the compact
// (phone) layout with `setCompactViewport`.
const state = {compact: false};
export const setCompactViewport = (compact: boolean) => {
    state.compact = compact;
};
Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
        matches: state.compact && /max-width/.test(query),
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
    }),
});

// JSDOM ships no ResizeObserver; size-aware components observe on mount.
if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
}

// The shell's and the kit's strings, in English.
const {createIntl} = await import('@duckbugio/glass-intl');
createIntl({languages: ['en', 'ru', 'de', 'es', 'fr', 'pt']}).setLanguage('en');
