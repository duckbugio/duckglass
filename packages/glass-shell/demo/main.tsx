import '@duckbug/glass-ui/styles.css';

import {createGlassApp} from '../src';
import {manifest, routes} from '../examples/billing/app';

// The example app as an app mounts it: a manifest, routes and an accent.
createGlassApp({
    manifest,
    routes,
    theme: {accent: '#2f6fed'},
    intl: {languages: ['en', 'ru', 'de', 'es', 'fr', 'pt'], language: 'en'},
})
    .mount('#root')
    .catch((error: unknown) => {
        document.body.textContent = String(error);
    });
