import {t} from '@duckbugio/glass-intl';
import {languageName, useLanguage} from '@duckbugio/glass-shell';
import {Select} from '@duckbugio/glass-ui';
import {type ThemePreference, setTheme, useAppearance} from '@duckbugio/glass-ui/appearance';
import {SettingsGroup, SettingsHub, SettingsRow} from '@duckbugio/glass-ui/settings';

const THEMES: {id: ThemePreference; title: string}[] = [
    {id: 'system', title: 'preferences.system'},
    {id: 'light', title: 'preferences.light'},
    {id: 'dark', title: 'preferences.dark'},
];

/**
 * The person's preferences, both from the kit: the interface language (`useLanguage`, each
 * language named in itself) and the appearance (`setTheme`), a choice of rows.
 */
export function PreferencesPage() {
    const {language, languages, setLanguage} = useLanguage();
    const {theme} = useAppearance();
    return (
        <SettingsHub>
            <SettingsGroup>
                <SettingsRow
                    left={t('preferences.language')}
                    showChevron={false}
                    right={
                        <Select
                            aria-label={t('preferences.language')}
                            value={[language]}
                            options={languages.map((code) => ({
                                value: code,
                                content: languageName(code),
                            }))}
                            onUpdate={([next]) => next && setLanguage(next)}
                        />
                    }
                />
            </SettingsGroup>
            <SettingsGroup title={t('preferences.appearance')}>
                {THEMES.map(({id, title}) => (
                    <SettingsRow
                        key={id}
                        left={t(title)}
                        pressed={theme === id}
                        showChevron={false}
                        onClick={() => setTheme(id)}
                    />
                ))}
            </SettingsGroup>
        </SettingsHub>
    );
}
