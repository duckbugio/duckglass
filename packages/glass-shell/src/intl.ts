import {type Params, intl} from '@duckbugio/glass-intl';
import {useSyncExternalStore} from 'react';

import {de} from './locales/de';
import {en} from './locales/en';
import {es} from './locales/es';
import {fr} from './locales/fr';
import {pt} from './locales/pt';
import {ru} from './locales/ru';

/** The shell's strings, keyed without the `glass.shell.` prefix, per shipped language. */
export const shellDictionaries = {en, ru, de, es, fr, pt};

const PREFIX = 'glass.shell.';

// Library defaults, as the kit's: an app key of the same name wins.
for (const [language, dictionary] of Object.entries(shellDictionaries)) {
    intl.registerDefaults(
        language,
        Object.fromEntries(Object.entries(dictionary).map(([key, value]) => [PREFIX + key, value])),
    );
}

/** A shell string: `t('back')` reads `glass.shell.back`. */
export const t = (key: string, params?: Params): string => intl.t(PREFIX + key, params);

/** Re-renders on a language switch, so manifest titles (`title()`) follow the language. */
export const useIntlRevision = (): number =>
    useSyncExternalStore(
        (listener) => intl.subscribe(listener),
        () => intl.getRevision(),
        () => intl.getRevision(),
    );
