import {kit, shell} from '@duckbugio/glass-config/eslint';

// glass-shell is the one package that owns routing: the `shell` preset's import ban replaces the kit's there.
const shellImports = shell.at(-1);

export default [
    {
        ignores: [
            '**/dist/**',
            '**/node_modules/**',
            '**/target/**',
            'crates/**',
            'packages/glass-config/test/fixtures/**',
        ],
    },
    ...kit,
    {...shellImports, files: ['packages/glass-shell/**']},
];
