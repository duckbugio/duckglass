import '@duckbugio/glass-ui/styles.css';
import '@duckbugio/glass-shell/styles.css';

import {createGlassApp} from '@duckbugio/glass-shell';
import {manifest} from './manifest';
import {routes} from './routes';
import theme from './theme.json';

// The whole app: a manifest, routes, the accent and the languages. The shell draws the chrome
// of every device; `src/theme.json` also feeds the Vite preset and `glass native`.
createGlassApp({
    manifest,
    routes,
    theme,
    intl: {
        languages: ['en', 'ru'],
        fallback: 'en',
        // Vite makes a chunk of every file in src/locales: keep only languages there.
        load: (language) => import(`./locales/${language}.ts`),
    },
})
    .mount('#root')
    .catch((error: unknown) => {
        document.body.textContent = String(error);
    });
