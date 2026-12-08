import {t} from '@duckbug/glass-intl';
import {StandalonePage} from '@duckbug/glass-shell';
import {Button, Text} from '@duckbug/glass-ui';
import {useNavigate, useSearchParams} from 'react-router';
import {signIn} from '../mock/session';

/**
 * The standalone sign-in page (`layout: 'standalone'`): no chrome, the kit's centred frame, the
 * brand as the header; signing in returns to where the visitor was going.
 */
export default function LoginPage() {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    return (
        <StandalonePage>
            <Text variant="header-1">{t('app.name')}</Text>
            <Text color="secondary">{t('login.lead')}</Text>
            <Button
                tone="primary"
                onClick={() => {
                    signIn();
                    navigate(params.get('returnTo') ?? '/', {replace: true});
                }}
            >
                {t('login.action')}
            </Button>
        </StandalonePage>
    );
}
