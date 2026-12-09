import {t} from '@duckbugio/glass-intl';
import {useSpaLinkProps} from '@duckbugio/glass-shell';
import {SettingsGroup, SettingsHub, SettingsRow} from '@duckbugio/glass-ui/settings';
import {SETTINGS_PAGES, SETTINGS_PAGE_IDS} from './pages';

/**
 * The settings hub: rows with icons that push a nested page with Back. The person's identity
 * lives on the account page, not here.
 */
export default function SettingsHubPage() {
    const link = useSpaLinkProps();
    return (
        <SettingsHub>
            <SettingsGroup title={t('settings.you')}>
                {SETTINGS_PAGE_IDS.slice(0, 2).map((id) => (
                    <SettingsRow
                        key={id}
                        {...link(`/settings/${id}`)}
                        icon={SETTINGS_PAGES[id].icon}
                        left={t(SETTINGS_PAGES[id].title)}
                    />
                ))}
            </SettingsGroup>
            <SettingsGroup title={t('settings.workspace')}>
                {SETTINGS_PAGE_IDS.slice(2).map((id) => (
                    <SettingsRow
                        key={id}
                        {...link(`/settings/${id}`)}
                        icon={SETTINGS_PAGES[id].icon}
                        left={t(SETTINGS_PAGES[id].title)}
                    />
                ))}
            </SettingsGroup>
        </SettingsHub>
    );
}
