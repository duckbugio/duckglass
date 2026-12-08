import {t} from '@duckbug/glass-intl';
import {useSpaLinkProps} from '@duckbug/glass-shell';
import {
    SettingsGroup,
    SettingsHub,
    SettingsIdentity,
    SettingsRow,
} from '@duckbug/glass-ui/settings';
import {SETTINGS_PAGES} from './pages';

/** The settings hub: rows that push a nested page with Back. */
export default function SettingsHubPage() {
    const link = useSpaLinkProps();
    return (
        <SettingsHub>
            <SettingsIdentity name="Ada Lovelace" subtitle="ada@example.com" />
            <SettingsGroup title={t('settings.workspace')}>
                {SETTINGS_PAGES.map((id) => (
                    <SettingsRow key={id} {...link(`/settings/${id}`)} left={t(`settings.${id}`)} />
                ))}
            </SettingsGroup>
        </SettingsHub>
    );
}
