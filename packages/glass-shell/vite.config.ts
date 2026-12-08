import {readFileSync} from 'node:fs';

import {defineConfig} from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
    dependencies: Record<string, string>;
    peerDependencies: Record<string, string>;
};
const externals = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.peerDependencies)];

// The shell's JavaScript and one styles.css with its chrome. Declarations come from tsc
// (tsconfig.build.json).
export default defineConfig({
    build: {
        outDir: 'dist',
        emptyOutDir: false,
        sourcemap: true,
        minify: false,
        cssCodeSplit: false,
        lib: {entry: {index: 'src/index.ts'}, formats: ['es'], cssFileName: 'styles'},
        rollupOptions: {
            external: (id) =>
                externals.some((name) => id === name || id.startsWith(`${name}/`)) ||
                id === 'react/jsx-runtime',
        },
    },
});
