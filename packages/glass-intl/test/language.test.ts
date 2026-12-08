import {describe, expect, it} from 'vitest';

import {detectBrowserLanguage, normalizeLanguage, parseLanguage} from '../src/index.js';

const LANGUAGES = ['en', 'ru', 'es', 'de', 'fr', 'pt'] as const;

describe('supported interface languages', () => {
    it('normalizes regional locales and falls back for unsupported languages', () => {
        for (const [locale, language] of [
            ['en-GB', 'en'],
            ['ru-RU', 'ru'],
            ['es-MX', 'es'],
            ['de-DE', 'de'],
            ['fr-CA', 'fr'],
            ['pt_BR', 'pt'],
            ['PT-pt', 'pt'],
            ['ja', 'en'],
        ]) {
            expect(normalizeLanguage(locale, LANGUAGES, 'en')).toBe(language);
        }
        expect(normalizeLanguage(null, LANGUAGES, 'en')).toBe('en');
        expect(parseLanguage('ja', LANGUAGES)).toBeUndefined();
    });

    it('reads the browser language', () => {
        expect(detectBrowserLanguage(LANGUAGES, 'ru')).toBe(
            normalizeLanguage(navigator.language, LANGUAGES, 'ru'),
        );
    });
});
