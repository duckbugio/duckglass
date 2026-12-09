import {t} from '@duckbugio/glass-intl';
import {EmptyState, Switch, Text} from '@duckbugio/glass-ui';
import {SettingsGroup, SettingsHub, SettingsRow} from '@duckbugio/glass-ui/settings';
import {useState} from 'react';
import {useParams} from 'react-router';
import {useUser} from '../../mock/session';
import {isSettingsPage} from './pages';
import {PreferencesPage} from './PreferencesPage';
import {ProfilePage} from './ProfilePage';

/** Notifications: on/off choices are `Switch` rows; what explains them is the group's hint. */
function NotificationsPage() {
    const [paid, setPaid] = useState(true);
    const [overdue, setOverdue] = useState(true);
    return (
        <SettingsHub>
            <SettingsGroup hint={t('notifications.hint')}>
                <SettingsRow
                    left={t('notifications.paid')}
                    showChevron={false}
                    right={<Switch checked={paid} onUpdate={setPaid} />}
                />
                <SettingsRow
                    left={t('notifications.overdue')}
                    showChevron={false}
                    right={<Switch checked={overdue} onUpdate={setOverdue} />}
                />
            </SettingsGroup>
        </SettingsHub>
    );
}

/** An id as long as a real one: the value ellipsizes, the name keeps its place. */
const BILLING_ACCOUNT = 'acct_01JD8X4N6P9QK2V7R3T5W8Y0ZB-eu-central-1';

/** Billing details: read-only values, name leading and value trailing in secondary text. */
function BillingPage() {
    const user = useUser();
    return (
        <SettingsHub>
            <SettingsGroup>
                <SettingsRow
                    left={t('billing.plan')}
                    showChevron={false}
                    right={<Text color="secondary">{t('billing.free')}</Text>}
                />
                <SettingsRow
                    left={t('billing.email')}
                    showChevron={false}
                    right={<Text color="secondary">{user.email}</Text>}
                />
                <SettingsRow
                    left={t('billing.account')}
                    showChevron={false}
                    right={<Text color="secondary">{BILLING_ACCOUNT}</Text>}
                />
            </SettingsGroup>
        </SettingsHub>
    );
}

/**
 * A nested settings page: Back and the edge swipe return to the hub. The header already names
 * the page, so its first group has no heading of its own.
 */
export default function SettingsDetailPage() {
    const {page} = useParams();
    if (!isSettingsPage(page)) return <EmptyState fill title={t('settings.unknown')} />;
    if (page === 'profile') return <ProfilePage />;
    if (page === 'preferences') return <PreferencesPage />;
    if (page === 'notifications') return <NotificationsPage />;
    return <BillingPage />;
}
