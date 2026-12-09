import '@duckbugio/glass-ui/styles.css';
import './gallery.css';

import {createIntl} from '@duckbugio/glass-intl';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';

import {App} from './App';

const LANGUAGES = ['en', 'ru', 'de', 'es', 'fr', 'pt'] as const;

const intl = createIntl({languages: LANGUAGES});
const requested = new URLSearchParams(window.location.search).get('lang');
intl.setLanguage(LANGUAGES.find((language) => language === requested) ?? 'en');

const container = document.getElementById('root');
if (container) {
    createRoot(container).render(
        <StrictMode>
            <App languages={LANGUAGES} />
        </StrictMode>,
    );
}
