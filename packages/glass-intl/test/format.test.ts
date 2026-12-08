import {beforeEach, expect, it, vi} from 'vitest';

import type {Dictionary, Params} from '../src/index.js';

/*
 * The expected strings were produced by @gravity-ui/i18n 1.8.0 (the runtime this package
 * replaces) from the same dictionaries and parameters, so `t` keeps its observable behaviour:
 * interpolation, Intl plural rules, legacy plural tuples, `$t{}` references and fallback.
 */

beforeEach(() => vi.resetModules());

async function setup(en: Dictionary, ru: Dictionary = {}) {
    const api = await import('../src/index.js');
    const intl = api.createIntl({languages: ['en', 'ru'], fallback: 'en'});
    intl.register('en', en);
    intl.register('ru', ru);
    return {intl, t: api.t};
}

type Row = [language: 'en' | 'ru', key: string, params: Params | undefined, expected: string];

const INTERPOLATION: Row[] = [
    ['en', 'count', {count: 0}, '0 tasks'],
    ['en', 'fallback', {count: 0}, '0 fallback'],
    ['en', 'missing', {count: 0}, 'missing'],
    ['en', 'count', {count: 1}, '1 task'],
    ['en', 'fallback', {count: 1}, '1 fallback'],
    ['en', 'missing', {count: 1}, 'missing'],
    ['en', 'count', {count: 2}, '2 tasks'],
    ['en', 'fallback', {count: 2}, '2 fallback'],
    ['en', 'missing', {count: 2}, 'missing'],
    ['en', 'count', {count: 5}, '5 tasks'],
    ['en', 'fallback', {count: 5}, '5 fallback'],
    ['en', 'missing', {count: 5}, 'missing'],
    ['en', 'count', {count: 11}, '11 tasks'],
    ['en', 'fallback', {count: 11}, '11 fallback'],
    ['en', 'missing', {count: 11}, 'missing'],
    ['en', 'count', {count: 21}, '21 tasks'],
    ['en', 'fallback', {count: 21}, '21 fallback'],
    ['en', 'missing', {count: 21}, 'missing'],
    ['en', 'count', {count: -1}, '-1 task'],
    ['en', 'fallback', {count: -1}, '-1 fallback'],
    ['en', 'missing', {count: -1}, 'missing'],
    ['en', 'count', {count: 1.5}, '1.5 tasks'],
    ['en', 'fallback', {count: 1.5}, '1.5 fallback'],
    ['en', 'missing', {count: 1.5}, 'missing'],
    ['en', 'hello', undefined, 'Hi {{name}}'],
    ['en', 'hello', {}, 'Hi {{name}}'],
    ['en', 'hello', {name: 'Alice'}, 'Hi Alice'],
    ['en', 'hello', {name: 'Bob'}, 'Hi Bob'],
    ['en', 'hello', {name: null}, 'Hi null'],
    ['ru', 'count', {count: 0}, '0 задач'],
    ['ru', 'fallback', {count: 0}, '0 fallback'],
    ['ru', 'missing', {count: 0}, 'missing'],
    ['ru', 'count', {count: 1}, '1 задача'],
    ['ru', 'fallback', {count: 1}, '1 fallback'],
    ['ru', 'missing', {count: 1}, 'missing'],
    ['ru', 'count', {count: 2}, '2 задачи'],
    ['ru', 'fallback', {count: 2}, '2 fallback'],
    ['ru', 'missing', {count: 2}, 'missing'],
    ['ru', 'count', {count: 5}, '5 задач'],
    ['ru', 'fallback', {count: 5}, '5 fallback'],
    ['ru', 'missing', {count: 5}, 'missing'],
    ['ru', 'count', {count: 11}, '11 задач'],
    ['ru', 'fallback', {count: 11}, '11 fallback'],
    ['ru', 'missing', {count: 11}, 'missing'],
    ['ru', 'count', {count: 21}, '21 задача'],
    ['ru', 'fallback', {count: 21}, '21 fallback'],
    ['ru', 'missing', {count: 21}, 'missing'],
    ['ru', 'count', {count: -1}, '-1 задача'],
    ['ru', 'fallback', {count: -1}, '-1 fallback'],
    ['ru', 'missing', {count: -1}, 'missing'],
    ['ru', 'count', {count: 1.5}, '1.5 задачи'],
    ['ru', 'fallback', {count: 1.5}, '1.5 fallback'],
    ['ru', 'missing', {count: 1.5}, 'missing'],
    ['ru', 'hello', undefined, 'Привет {{name}}'],
    ['ru', 'hello', {}, 'Привет {{name}}'],
    ['ru', 'hello', {name: 'Alice'}, 'Привет Alice'],
    ['ru', 'hello', {name: 'Bob'}, 'Привет Bob'],
    ['ru', 'hello', {name: null}, 'Привет null'],
];

it('matches Gravity interpolation, plural rules and fallback across language switches', async () => {
    const {intl, t} = await setup(
        {
            count: {one: '{{count}} task', other: '{{count}} tasks'},
            hello: 'Hi {{name}}',
            fallback: '{{count}} fallback',
        },
        {
            count: {
                one: '{{count}} задача',
                few: '{{count}} задачи',
                many: '{{count}} задач',
                other: '{{count}} задачи',
            },
            hello: 'Привет {{name}}',
        },
    );
    for (const pass of [1, 2]) {
        for (const [language, key, params, expected] of INTERPOLATION) {
            intl.setLanguage(language);
            expect(t(key, params), `${pass} ${language} ${key} ${JSON.stringify(params)}`).toBe(
                expected,
            );
        }
    }
    intl.register('ru', {hello: 'Updated {{name}}'});
    intl.setLanguage('ru');
    expect(t('hello', {name: 'Alice'})).toBe('Updated Alice');
});

it('keeps nested references and unusual parameter records', async () => {
    const {t} = await setup({
        plain: 'Save',
        nested: 'Action $t{plain}',
        unknown: '$t{missing}',
        explicit: '$t{ui::plain}',
        deep: '$t{nested}',
        plural: {one: '$t{plain}', other: '{{count}} tasks'},
        input: '{{value}}',
        assembled: '{{a}}{{b}}',
        literal: '${{tail}}',
    });
    const cases: Array<[string, Params | undefined, string]> = [
        ['nested', undefined, 'Action Save'],
        ['unknown', {}, 'unknown'],
        ['explicit', {}, 'Save'],
        ['deep', {}, 'deep'],
        ['plural', {count: 1}, 'plural'],
        ['input', {value: '$t{plain}'}, 'Save'],
        ['assembled', {a: '$', b: 't{plain}'}, 'Save'],
        ['literal', {tail: 't{plain}'}, 'Save'],
        [
            'input',
            {
                get value() {
                    return 'Save';
                },
            },
            'Save',
        ],
        ['input', {value: {toString: () => 'Save'}}, 'Save'],
        ['input', Object.assign(Object.create({}) as Params, {value: 'Save'}), 'Save'],
    ];
    for (const [key, params, expected] of cases) {
        expect(t(key, params), key).toBe(expected);
    }
});

const PLURALS: Row[] = [
    ['en', 'legacy', undefined, 'legacy'],
    ['en', 'partial', undefined, 'partial'],
    ['en', 'legacy', {}, 'legacy'],
    ['en', 'partial', {}, 'partial'],
    ['en', 'legacy', {count: 0}, '0 many'],
    ['en', 'partial', {count: 0}, 'Other'],
    ['en', 'legacy', {count: 1}, '1 one'],
    ['en', 'partial', {count: 1}, 'One'],
    ['en', 'legacy', {count: 2}, '2 many'],
    ['en', 'partial', {count: 2}, 'Other'],
    ['en', 'legacy', {count: 5}, '5 many'],
    ['en', 'partial', {count: 5}, 'Other'],
    ['en', 'legacy', {count: 11}, '11 many'],
    ['en', 'partial', {count: 11}, 'Other'],
    ['en', 'legacy', {count: 21}, '21 many'],
    ['en', 'partial', {count: 21}, 'Other'],
    ['en', 'legacy', {count: -1}, '-1 one'],
    ['en', 'partial', {count: -1}, 'One'],
    ['en', 'legacy', {count: 1.5}, '1.5 many'],
    ['en', 'partial', {count: 1.5}, 'Other'],
    ['ru', 'legacy', undefined, 'legacy'],
    ['ru', 'partial', undefined, 'partial'],
    ['ru', 'legacy', {}, 'legacy'],
    ['ru', 'partial', {}, 'partial'],
    ['ru', 'legacy', {count: 0}, '0 много'],
    ['ru', 'partial', {count: 0}, 'partial'],
    ['ru', 'legacy', {count: 1}, '1 один'],
    ['ru', 'partial', {count: 1}, 'Один'],
    ['ru', 'legacy', {count: 2}, '2 несколько'],
    ['ru', 'partial', {count: 2}, 'partial'],
    ['ru', 'legacy', {count: 5}, '5 много'],
    ['ru', 'partial', {count: 5}, 'partial'],
    ['ru', 'legacy', {count: 11}, '11 много'],
    ['ru', 'partial', {count: 11}, 'partial'],
    ['ru', 'legacy', {count: 21}, '21 один'],
    ['ru', 'partial', {count: 21}, 'Один'],
    ['ru', 'legacy', {count: -1}, '-1 один'],
    ['ru', 'partial', {count: -1}, 'Один'],
    ['ru', 'legacy', {count: 1.5}, '1.5 несколько'],
    ['ru', 'partial', {count: 1.5}, 'partial'],
];

it('preserves legacy plural tuples, missing counts and incomplete plural forms', async () => {
    const {intl, t} = await setup(
        {
            legacy: ['{{count}} one', '{{count}} few', '{{count}} many'],
            partial: {one: 'One', other: 'Other'},
        },
        {
            legacy: ['{{count}} один', '{{count}} несколько', '{{count}} много'],
            partial: {one: 'Один'},
        },
    );
    for (const [language, key, params, expected] of PLURALS) {
        intl.setLanguage(language);
        expect(t(key, params), `${language} ${key} ${JSON.stringify(params)}`).toBe(expected);
    }
});
