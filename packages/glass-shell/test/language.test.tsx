import {createIntl, intl} from '@duckbugio/glass-intl';
import {act, renderHook} from '@testing-library/react';
import {MemoryRouter} from 'react-router';
import {afterEach, describe, expect, it} from 'vitest';
import {isAppPath, languageName, useLanguage, useReturnTo} from '../src';
import {LANGUAGE_KEY, storedLanguage} from '../src/app/language';

afterEach(() => window.localStorage.clear());

describe('useLanguage', () => {
    afterEach(() => intl.setLanguage('en'));

    it('switches the language and keeps the choice for the next start', async () => {
        createIntl({languages: ['en', 'ru']});
        intl.register('en', {'app.hello': 'Hi'});
        intl.register('ru', {'app.hello': 'Привет'});
        intl.setLanguage('en');
        const {result} = renderHook(() => useLanguage());
        expect(result.current).toMatchObject({language: 'en', languages: ['en', 'ru']});
        await act(() => result.current.setLanguage('ru'));
        expect(result.current.language).toBe('ru');
        expect(intl.t('app.hello')).toBe('Привет');
        expect(window.localStorage.getItem(LANGUAGE_KEY)).toBe('ru');
        expect(storedLanguage(['en', 'ru'])).toBe('ru');
        expect(storedLanguage(['en'])).toBeUndefined();
    });

    it('names a language in that language', () => {
        expect(languageName('ru')).toBe('Русский');
        expect(languageName('en')).toBe('English');
    });
});

describe('useReturnTo', () => {
    const returnTo = (search: string) =>
        renderHook(() => useReturnTo(), {
            wrapper: ({children}) => (
                <MemoryRouter initialEntries={[`/login${search}`]}>{children}</MemoryRouter>
            ),
        }).result.current;

    it('returns to a path of the app and refuses anything else', () => {
        expect(returnTo('?returnTo=%2Finvoices%3Finvoice%3D1')).toBe('/invoices?invoice=1');
        expect(returnTo('')).toBe('/');
        for (const bad of [
            'https://evil.test/',
            '//evil.test',
            '/\\evil.test',
            'mailto:x@evil.test',
        ])
            expect(returnTo(`?returnTo=${encodeURIComponent(bad)}`), bad).toBe('/');
        expect(isAppPath('/a')).toBe(true);
        expect(isAppPath('a')).toBe(false);
    });
});
