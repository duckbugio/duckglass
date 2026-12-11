import {existsSync, readFileSync} from 'node:fs';

import {defineConfig} from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
    dependencies: Record<string, string>;
    peerDependencies: Record<string, string>;
};
const ENTRIES = [
    'index',
    'page',
    'filters',
    'settings',
    'native',
    'markdown',
    'media',
    'date-picker',
    'appearance',
    'platform',
    'haptics',
    'internal',
];
const externals = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.peerDependencies)];

// The JavaScript of every entry, plus one styles.css with every kit style (light and dark).
// Declarations come from tsc (tsconfig.build.json).
// Read by the consumer's bundler, not frozen into the kit's build (platform/buildEnv.ts).
const runtimeEnv = ['TAURI_ENV_PLATFORM', 'TAURI_ENV_PLATFORM_VERSION', 'VITE_APP_VERSION', 'DEV'];

export default defineConfig({
    define: Object.fromEntries(
        runtimeEnv.map((name) => [`import.meta.env.${name}`, `import.meta.env.${name}`]),
    ),
    build: {
        outDir: 'dist',
        emptyOutDir: false,
        sourcemap: true,
        minify: false,
        cssCodeSplit: false,
        lib: {
            entry: Object.fromEntries(
                ENTRIES.map((name) => [name, `src/entries/${name}.ts`]).filter(([, file]) =>
                    existsSync(new URL(file, import.meta.url)),
                ),
            ),
            formats: ['es'],
            cssFileName: 'styles',
        },
        rollupOptions: {
            external: (id) =>
                externals.some((name) => id === name || id.startsWith(`${name}/`)) ||
                id === 'react/jsx-runtime',
        },
    },
});
