import {describe, expect, it} from 'vitest';
import {isChunkLoadError} from './isChunkLoadError';

describe('asset load failures', () => {
    it.each([
        'Failed to fetch dynamically imported module: /assets/App-previous.js',
        'Importing a module script failed.',
        'Unable to preload CSS for /assets/App-previous.css',
    ])('recognizes %s', (message) => {
        expect(isChunkLoadError(new TypeError(message))).toBe(true);
    });
    it('does not classify an application exception as a missing asset', () => {
        expect(isChunkLoadError(new TypeError('Cannot read properties of undefined'))).toBe(false);
    });
});
