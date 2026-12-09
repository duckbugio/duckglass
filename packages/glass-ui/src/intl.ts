import {type Params, countText as count, getLanguage, intl} from '@duckbugio/glass-intl';
import {useSyncExternalStore} from 'react';

import {de} from './locales/de';
import {en} from './locales/en';
import {es} from './locales/es';
import {fr} from './locales/fr';
import {pt} from './locales/pt';
import {ru} from './locales/ru';

/** The kit's strings, keyed without the `glass.` prefix, per shipped language. */
export const kitDictionaries = {en, ru, de, es, fr, pt};

const PREFIX = 'glass.';

// The kit registers its strings as library defaults: an app key of the same name wins.
for (const [language, dictionary] of Object.entries(kitDictionaries)) {
    intl.registerDefaults(
        language,
        Object.fromEntries(Object.entries(dictionary).map(([key, value]) => [PREFIX + key, value])),
    );
}

/** A kit string: `t('common.close')` reads `glass.common.close`. */
export const t = (key: string, params?: Params): string => intl.t(PREFIX + key, params);

/** A kit count string in its plural form (`glass.<key>.one|few|many|other`). */
export const countText = (key: string, value: number, params?: Params): string =>
    count(PREFIX + key, value, params);

export {getLanguage};

/** Re-renders a component when the language or a dictionary changes. */
export const useIntlRevision = (): number =>
    useSyncExternalStore(
        (listener) => intl.subscribe(listener),
        () => intl.getRevision(),
        () => intl.getRevision(),
    );
