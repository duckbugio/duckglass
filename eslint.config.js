import {kit} from '@duckbug/glass-config/eslint';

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
];
