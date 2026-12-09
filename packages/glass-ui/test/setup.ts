import '@testing-library/jest-dom/vitest';

// JSDOM has no layout or scrolling implementation.
if (typeof Element.prototype.scrollIntoView !== 'function') {
    Element.prototype.scrollIntoView = () => {};
}

// JSDOM ships no matchMedia; media-aware hooks call it on mount.
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: (query: string) => ({
            matches: false,
            media: query,
            onchange: null,
            addListener: () => {},
            removeListener: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            dispatchEvent: () => false,
        }),
    });
}

// JSDOM ships no ResizeObserver; size-aware components observe on mount.
if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
}

// Component tests read the kit's strings in every language; English is the default.
const {createIntl} = await import('@duckbugio/glass-intl');
createIntl({languages: ['en', 'ru', 'de', 'es', 'fr', 'pt']}).setLanguage('en');
