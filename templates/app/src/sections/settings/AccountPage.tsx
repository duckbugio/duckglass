import {t} from '@duckbugio/glass-intl';
import {
    SettingsGroup,
    SettingsHub,
    SettingsIdentity,
    SettingsRow,
} from '@duckbugio/glass-ui/settings';
import {signOut, useUser} from '../../mock/session';

/** The account's hub: the dock's last item on a phone, the sidebar card's target on desktop. */
export default function AccountPage() {
    const user = useUser();
    return (
        <SettingsHub>
            <SettingsIdentity name={user.name} subtitle={user.email} />
            <SettingsGroup>
                <SettingsRow left={t('account.signOut')} destructive onClick={signOut} />
            </SettingsGroup>
        </SettingsHub>
    );
}
