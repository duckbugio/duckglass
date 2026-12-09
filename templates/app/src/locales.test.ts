import {checkParity} from '@duckbugio/glass-intl/testing';
import {describe, expect, it} from 'vitest';
import en from './locales/en';
import ru from './locales/ru';

describe('locales', () => {
    it('gives every language the same messages and parameters as English', () => {
        expect(checkParity({en, ru})).toEqual([]);
    });
});
