import {t} from '@duckbug/glass-intl';
import {
    SettingsGroup,
    SettingsHub,
    SettingsIdentity,
    SettingsRow,
} from '@duckbug/glass-ui/settings';
import {signOut} from '../../mock/session';

/** The account's hub: the dock's last item on a phone, the sidebar card's target on desktop. */
export default function AccountPage() {
    return (
        <SettingsHub>
            <SettingsIdentity name="Ada Lovelace" subtitle="ada@example.com" />
            <SettingsGroup>
                <SettingsRow left={t('account.signOut')} destructive onClick={signOut} />
            </SettingsGroup>
        </SettingsHub>
    );
}
