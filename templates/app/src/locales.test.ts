import {describe, expect, it} from 'vitest';
import en from './locales/en';
import ru from './locales/ru';

const base = (key: string) => key.replace(/\.(zero|one|two|few|many|other)$/, '');

describe('locales', () => {
    it('gives every language the same messages', () => {
        expect([...new Set(Object.keys(ru).map(base))].sort()).toEqual(
            [...new Set(Object.keys(en).map(base))].sort(),
        );
    });

    it('writes plural forms as flat keys with every form of the language', () => {
        for (const [key, value] of Object.entries({...en, ...ru}))
            expect(typeof value, key).toBe('string');
        for (const form of ['one', 'few', 'many', 'other'])
            expect(ru[`invoices.due.${form}`]).toBeDefined();
        for (const form of ['one', 'other']) expect(en[`invoices.due.${form}`]).toBeDefined();
    });
});
