import {expect, it} from 'vitest';

import {checkParity} from '../src/testing.js';

it('accepts dictionaries with the same keys and parameters', () => {
    expect(
        checkParity({
            en: {a: 'Hi {{name}}', 'n.one': '{{count}} item', 'n.other': '{{count}} items'},
            ru: {
                a: 'Привет, {{name}}',
                'n.one': '{{count}} пункт',
                'n.few': '{{count}} пункта',
                'n.many': '{{count}} пунктов',
                'n.other': '{{count}} пункта',
            },
        }),
    ).toEqual([]);
});

it('reports missing, extra, empty and mismatched keys', () => {
    expect(
        checkParity(
            {
                en: {a: 'A {{x}}', b: 'B', c: 'C', d: ''},
                de: {a: 'A {{y}}', c: ' ', d: '', e: 'E', 'b.few': 'B'},
            },
            {ignore: (language, key) => language === 'de' && key === 'e'},
        ),
    ).toEqual([
        {language: 'de', key: 'a', problem: 'params'},
        {language: 'de', key: 'b', problem: 'missing'},
        {language: 'de', key: 'c', problem: 'empty'},
        {language: 'de', key: 'b.few', problem: 'extra'},
    ]);
});
