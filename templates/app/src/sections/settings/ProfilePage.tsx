import {t} from '@duckbugio/glass-intl';
import {Alert, Dialog, TextInput} from '@duckbugio/glass-ui';
import {SettingsGroup, SettingsHub, SettingsRow} from '@duckbugio/glass-ui/settings';
import {useState} from 'react';
import {updateUser, useUser} from '../../mock/session';

/** The profile: every field a row, Save and Cancel at the end of the form while it differs. */
export function ProfilePage() {
    const user = useUser();
    const [name, setName] = useState(user.name);
    const [email, setEmail] = useState(user.email);
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);
    const dirty = name !== user.name || email !== user.email;
    const valid = name.trim() !== '' && email.includes('@');
    const save = () => {
        setSaving(true);
        setFailed(false);
        updateUser({name: name.trim(), email: email.trim()}).then(
            () => setSaving(false),
            () => {
                setSaving(false);
                setFailed(true);
            },
        );
    };
    return (
        <SettingsHub>
            <SettingsGroup>
                <SettingsRow
                    left={t('profile.name')}
                    showChevron={false}
                    right={
                        <TextInput
                            aria-label={t('profile.name')}
                            placeholder={t('profile.required')}
                            value={name}
                            onUpdate={setName}
                        />
                    }
                />
                <SettingsRow
                    left={t('profile.email')}
                    showChevron={false}
                    right={
                        <TextInput
                            aria-label={t('profile.email')}
                            placeholder={t('profile.required')}
                            type="email"
                            value={email}
                            onUpdate={setEmail}
                        />
                    }
                />
            </SettingsGroup>
            {failed ? <Alert theme="danger" message={t('profile.saveFailed')} /> : null}
            {dirty ? (
                <Dialog.Footer
                    textButtonCancel={t('common.cancel')}
                    onClickButtonCancel={() => {
                        setName(user.name);
                        setEmail(user.email);
                        setFailed(false);
                    }}
                    textButtonApply={t('common.save')}
                    propsButtonApply={{disabled: !valid}}
                    onClickButtonApply={save}
                    loading={saving}
                />
            ) : null}
        </SettingsHub>
    );
}
