import {intl} from '@duckbugio/glass-intl';
import {useCallback} from 'react';
import {useIntlRevision} from '../intl';

/** Where the language the person chose is kept (the device's language until they choose). */
export const LANGUAGE_KEY = 'dg.language';

/** The language the person chose earlier, if it is one of the app's. */
export function storedLanguage(languages: readonly string[]): string | undefined {
    try {
        const stored = window.localStorage.getItem(LANGUAGE_KEY);
        return stored && languages.includes(stored) ? stored : undefined;
    } catch {
        return undefined;
    }
}

/** A language's name in that language, capitalised: `ru` → "Русский". */
export function languageName(language: string): string {
    const name = new Intl.DisplayNames([language], {type: 'language'}).of(language) ?? language;
    return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
}

export type LanguageSetting = {
    /** The language shown now. */
    language: string;
    /** The app's languages (`createGlassApp({intl: {languages}})`), in their order. */
    languages: readonly string[];
    /** Loads the language, shows it and keeps it for the next start. */
    setLanguage: (language: string) => Promise<void>;
};

/**
 * The interface language as a setting: a Language row of the app's preferences reads it and
 * calls `setLanguage`; every title, string and date follows at once.
 */
export function useLanguage(): LanguageSetting {
    useIntlRevision();
    const setLanguage = useCallback(async (language: string) => {
        await intl.prepare(language);
        intl.setLanguage(language);
        document.documentElement.lang = language;
        try {
            window.localStorage.setItem(LANGUAGE_KEY, language);
        } catch {
            // The choice lasts for this session when storage is unavailable.
        }
    }, []);
    return {language: intl.getLanguage(), languages: intl.languages, setLanguage};
}
