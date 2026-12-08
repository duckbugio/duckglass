import {describe, expect, it} from 'vitest';
import {createNativeSearchRevision} from './nativeSearchRevision';

describe('native controlled search revisions', () => {
    it('keeps the delayed echo older than the current native edit', () => {
        const state = createNativeSearchRevision('');
        state.record({value: 'a', revision: 1});
        state.record({value: 'ab', revision: 2});
        expect(state.resolve('a')).toBe(1);
        expect(state.resolve('ab')).toBe(2);
        expect(state.resolve('ab')).toBe(2);
    });
    it('programmatic changes supersede pending input and reject its late events', () => {
        const state = createNativeSearchRevision('');
        state.record({value: 'a', revision: 1});
        expect(state.resolve('restored')).toBe(2);
        expect(state.record({value: 'ab', revision: 1})).toBe(false);
        expect(state.record({value: 'restored!', revision: 3})).toBe(true);
        expect(state.resolve('restored!')).toBe(3);
    });
    it('an already acknowledged value can later be restored programmatically', () => {
        const state = createNativeSearchRevision('');
        state.record({value: 'a', revision: 1});
        expect(state.resolve('a')).toBe(1);
        state.record({value: 'b', revision: 2});
        expect(state.resolve('b')).toBe(2);
        expect(state.resolve('a')).toBe(3);
    });
});
