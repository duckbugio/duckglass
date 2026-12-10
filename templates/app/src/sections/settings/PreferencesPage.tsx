import {type GlassIcon, icons} from '@duckbugio/glass-icons';
import {t} from '@duckbugio/glass-intl';
import {languageName, useLanguage} from '@duckbugio/glass-shell';
import {Select} from '@duckbugio/glass-ui';
import {type ThemePreference, setTheme, useAppearance} from '@duckbugio/glass-ui/appearance';
import {SettingsGroup, SettingsHub, SettingsRow} from '@duckbugio/glass-ui/settings';

const THEMES: {id: ThemePreference; title: string; icon: GlassIcon}[] = [
    {id: 'system', title: 'preferences.system', icon: icons.contrast},
    {id: 'light', title: 'preferences.light', icon: icons.sun},
    {id: 'dark', title: 'preferences.dark', icon: icons.moon},
];

/**
 * The person's preferences, both from the kit: the interface language (`useLanguage`, each
 * language named in itself) and the appearance (`setTheme`), each a row whose value opens a
 * choice sheet.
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
                            filterSheet
                            value={[language]}
                            options={languages.map((code) => ({
                                value: code,
                                content: languageName(code),
                            }))}
                            onUpdate={([next]) => next && setLanguage(next)}
                        />
                    }
                />
                <SettingsRow
                    left={t('preferences.appearance')}
                    showChevron={false}
                    right={
                        <Select
                            aria-label={t('preferences.appearance')}
                            filterSheet
                            value={[theme]}
                            options={THEMES.map(({id, title, icon}) => ({
                                value: id,
                                content: t(title),
                                icon,
                            }))}
                            onUpdate={([next]) => next && setTheme(next)}
                        />
                    }
                />
            </SettingsGroup>
        </SettingsHub>
    );
}
