import {t} from '@duckbug/glass-intl';
import {EmptyState, Switch, Text} from '@duckbug/glass-ui';
import {SettingsGroup, SettingsHub, SettingsRow} from '@duckbug/glass-ui/settings';
import {useState} from 'react';
import {useParams} from 'react-router';
import {isSettingsPage} from './pages';

/**
 * A nested settings page: Back and the edge swipe return to the hub. The header already names
 * the page, so its group has no heading of its own.
 */
export default function SettingsDetailPage() {
    const {page} = useParams();
    const [on, setOn] = useState(true);
    if (!isSettingsPage(page)) return <EmptyState fill title={t('settings.unknown')} />;
    return (
        <SettingsHub>
            <SettingsGroup>
                <SettingsRow
                    left={t('settings.emailMe')}
                    right={<Switch checked={on} onUpdate={setOn} />}
                />
                <SettingsRow
                    left={t('settings.language')}
                    right={<Text color="secondary">{t('settings.languageName')}</Text>}
                />
            </SettingsGroup>
        </SettingsHub>
    );
}
