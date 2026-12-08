import {beforeEach, expect, it, vi} from 'vitest';

// Each test gets a fresh registry: the module keeps one per page, on globalThis.
beforeEach(() => {
    vi.resetModules();
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('duckglass.intl')];
});
const load = async () => import('../src/index.js');

const LANGUAGES = ['en', 'ru', 'es', 'de', 'fr', 'pt'] as const;
type Language = (typeof LANGUAGES)[number];

const dictionaries: Record<Language, Record<string, string>> = {
    en: {'common.save': 'Save', 'common.cancel': 'Cancel'},
    ru: {'common.save': 'Сохранить'},
    es: {},
    de: {},
    fr: {'common.save': 'Enregistrer'},
    pt: {'account.personalization': 'Personalização'},
};

it('loads only the requested dictionary and shares concurrent requests', async () => {
    const {createIntl, t} = await load();
    const loader = vi.fn((language: Language) => Promise.resolve(dictionaries[language]));
    const intl = createIntl({languages: LANGUAGES, fallback: 'en', load: loader});
    await intl.prepare('en');
    await Promise.all([intl.prepare('fr'), intl.prepare('fr')]);
    await intl.prepare('fr');
    expect(loader.mock.calls.map(([language]) => language)).toEqual(['en', 'fr']);
    intl.setLanguage('fr');
    expect(t('common.save')).toBe('Enregistrer');
    expect(t('common.cancel')).toBe('Cancel');
});

it('accepts a module whose default export is the dictionary', async () => {
    const {createIntl, t} = await load();
    const intl = createIntl({
        languages: ['en', 'pt'],
        load: (language) =>
            Promise.resolve({default: language === 'pt' ? dictionaries.pt : dictionaries.en}),
    });
    await intl.prepare('pt');
    intl.setLanguage('pt');
    expect(t('account.personalization')).toBe('Personalização');
});

it('keeps the current language when a dictionary cannot load and commits only loaded ones', async () => {
    const {createIntl, getLanguage, t} = await load();
    const intl = createIntl({
        languages: LANGUAGES,
        load: (language) =>
            language === 'fr'
                ? Promise.reject(new Error('offline'))
                : Promise.resolve(dictionaries[language]),
    });
    await intl.prepare('en');
    intl.setLanguage('en');
    await expect(intl.prepare('fr')).rejects.toThrow('offline');
    expect(intl.isLoaded('fr')).toBe(false);
    expect(() => intl.setLanguage('fr')).toThrow('Language fr has not been loaded');
    expect(getLanguage()).toBe('en');
    expect(t('common.cancel')).toBe('Cancel');
    // A failed request is not cached: the next attempt loads again.
    await expect(intl.prepare('fr')).rejects.toThrow('offline');
});

it('returns literal labels as written and interpolates only with parameters', async () => {
    const {createIntl, t} = await load();
    createIntl({languages: ['en']}).register('en', {
        plain: 'Save',
        empty: '',
        template: 'Hello {{name}}',
    });
    expect(t('plain')).toBe('Save');
    expect(t('empty')).toBe('');
    expect(t('template')).toBe('Hello {{name}}');
    expect(t('template', {name: 'Alice'})).toBe('Hello Alice');
    expect(t('template', {name: 'Bob'})).toBe('Hello Bob');
});

it('resolves nested strings, plurals and parameterized labels', async () => {
    const {createIntl, t} = await load();
    const intl = createIntl({languages: ['en']});
    intl.register('en', {
        plain: 'Save',
        nested: 'Action: $t{plain}',
        count: {one: '{{count}} task', other: '{{count}} tasks'},
    });
    expect(t('nested')).toBe('Action: Save');
    expect(t('count', {count: 1})).toBe('1 task');
    expect(t('count', {count: 3})).toBe('3 tasks');
    expect(t('plain', {})).toBe('Save');
    expect(t('missing')).toBe('missing');
});

it('uses the active dictionary immediately and falls back to the fallback language', async () => {
    const {createIntl, t} = await load();
    const intl = createIntl({
        languages: LANGUAGES,
        load: (language) => Promise.resolve(dictionaries[language]),
    });
    await intl.prepare('en');
    expect(t('common.save')).toBe('Save');
    await intl.prepare('fr');
    intl.setLanguage('fr');
    expect(t('common.save')).toBe('Enregistrer');
    expect(t('common.cancel')).toBe('Cancel');
    expect(t('missing.translation')).toBe('missing.translation');
    intl.setLanguage('en');
    expect(t('common.save')).toBe('Save');
});

it('lets an app key override a library default without marking the language loaded', async () => {
    const {createIntl, t} = await load();
    const intl = createIntl({languages: ['en', 'ru'], load: () => Promise.resolve({})});
    intl.registerDefaults('en', {'glass.close': 'Close', 'glass.back': 'Back'});
    intl.registerDefaults('ru', {'glass.close': 'Закрыть'});
    expect(intl.isLoaded('ru')).toBe(false);
    intl.register('en', {'glass.back': 'Go back'});
    intl.register('ru', {});
    intl.setLanguage('ru');
    expect(t('glass.close')).toBe('Закрыть');
    expect(t('glass.back')).toBe('Go back');
    intl.register('ru', {'glass.close': 'Скрыть'});
    expect(t('glass.close')).toBe('Скрыть');
});

it('merges dictionaries registered in chunks and notifies subscribers', async () => {
    const {createIntl, t} = await load();
    const intl = createIntl({languages: ['en', 'ru']});
    const listener = vi.fn();
    const stop = intl.subscribe(listener);
    intl.register('en', {a: 'A'});
    intl.register('en', {b: 'B'});
    expect([t('a'), t('b')]).toEqual(['A', 'B']);
    intl.register('ru', {a: 'А'});
    intl.setLanguage('ru');
    intl.setLanguage('ru');
    expect(listener).toHaveBeenCalledTimes(4);
    stop();
    intl.setLanguage('en');
    expect(listener).toHaveBeenCalledTimes(4);
});

it('maps languages to locales for dates and numbers', async () => {
    const {createIntl, getLocale} = await load();
    const intl = createIntl({languages: ['en', 'pt'], locales: {en: 'en-US'}});
    expect(getLocale()).toBe('en-US');
    expect(getLocale('pt')).toBe('pt');
    intl.register('pt', {});
    intl.setLanguage('pt');
    expect(getLocale()).toBe('pt');
});

it('counts in the grammatical form of the active language', async () => {
    const {countText, createIntl} = await load();
    const intl = createIntl({languages: ['en', 'ru']});
    intl.register('en', {
        'tasks.count.one': '{{count}} task',
        'tasks.count.other': '{{count}} tasks',
        'items.new.other': 'Show {{count}} new {{kind}}',
    });
    intl.register('ru', {
        'tasks.count.one': '{{count}} задача',
        'tasks.count.few': '{{count}} задачи',
        'tasks.count.many': '{{count}} задач',
        'tasks.count.other': '{{count}} задачи',
    });
    expect(countText('tasks.count', 1)).toBe('1 task');
    expect(countText('tasks.count', 8)).toBe('8 tasks');
    expect(countText('items.new', 2, {kind: 'items'})).toBe('Show 2 new items');
    intl.setLanguage('ru');
    expect(countText('tasks.count', 34)).toBe('34 задачи');
    expect(countText('tasks.count', 21)).toBe('21 задача');
    expect(countText('tasks.count', 11)).toBe('11 задач');
    expect(countText('tasks.count', 1.5)).toBe('1.5 задачи');
    // A language without the form falls back to `.other`, here from English.
    expect(countText('items.new', 5, {kind: 'пунктов'})).toBe('Show 5 new пунктов');
});

it('lets every configured language be set when there is no loader', async () => {
    const {createIntl, t} = await load();
    const intl = createIntl({languages: ['en', 'ru']});
    intl.registerDefaults('ru', {'glass.close': 'Закрыть'});
    intl.setLanguage('ru');
    expect(t('glass.close')).toBe('Закрыть');
});

it('counts every change in a revision for useSyncExternalStore', async () => {
    const {createIntl} = await load();
    const intl = createIntl({languages: ['en', 'ru']});
    const before = intl.getRevision();
    intl.registerDefaults('en', {'glass.close': 'Close'});
    intl.setLanguage('ru');
    expect(intl.getRevision()).toBe(before + 2);
});

it('shares one registry between two loaded copies of the package', async () => {
    const first = await load();
    first.createIntl({languages: ['en']}).register('en', {shared: 'Shared'});
    vi.resetModules();
    const second = await load();
    expect(second.t('shared')).toBe('Shared');
    expect(second.intl).toBe(first.intl);
});
