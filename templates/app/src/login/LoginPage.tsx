import {t} from '@duckbugio/glass-intl';
import {StandalonePage, useManifest, useReturnTo} from '@duckbugio/glass-shell';
import {Alert, Button, Text, TextInput, useNavigation} from '@duckbugio/glass-ui';
import {useState} from 'react';
import {DEMO_EMAIL, signIn} from '../mock/session';

/**
 * The standalone sign-in page (`layout: 'standalone'`): no chrome, the kit's centred frame, the
 * brand as the header. Signing in is a request and then a move to where the visitor was going
 * (`useReturnTo` accepts paths of this app only).
 */
export default function LoginPage() {
    const {app} = useManifest();
    const returnTo = useReturnTo();
    const {navigate} = useNavigation();
    const [email, setEmail] = useState(DEMO_EMAIL);
    const [password, setPassword] = useState('');
    const [pending, setPending] = useState(false);
    const [failed, setFailed] = useState(false);
    const submit = () => {
        if (pending) return;
        setPending(true);
        setFailed(false);
        signIn(email, password).then(
            () => navigate(returnTo, {replace: true}),
            () => {
                setPending(false);
                setFailed(true);
            },
        );
    };
    return (
        <StandalonePage>
            <Text variant="header-1">{app.name}</Text>
            <Text color="secondary">{t('login.lead')}</Text>
            <TextInput
                label={t('login.email')}
                type="email"
                autoComplete="username"
                placeholder={t('login.emailPlaceholder')}
                value={email}
                onUpdate={setEmail}
            />
            <TextInput
                label={t('login.password')}
                type="password"
                autoComplete="current-password"
                placeholder={t('login.passwordPlaceholder')}
                value={password}
                onUpdate={setPassword}
                onKeyDown={(event) => event.key === 'Enter' && submit()}
            />
            {failed ? <Alert theme="danger" message={t('login.failed')} /> : null}
            <Button tone="primary" loading={pending} onClick={submit}>
                {t('login.action')}
            </Button>
        </StandalonePage>
    );
}
