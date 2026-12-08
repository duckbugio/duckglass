import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {ESLint} from 'eslint';
import {describe, expect, it} from 'vitest';

import {app, base, kit} from '../src/eslint/index.js';
import prettier from '../src/prettier.js';

const cwd = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

async function lint(config: typeof app, file: string) {
    const eslint = new ESLint({
        cwd,
        overrideConfigFile: true,
        // The fixture has no Prettier config file; pass the package's settings directly.
        overrideConfig: [
            ...config,
            {rules: {'prettier/prettier': ['error', prettier, {usePrettierrc: false}]}},
        ],
    });
    const [result] = await eslint.lintFiles([file]);
    return result.messages.map((message) => message.ruleId);
}

describe('eslint presets', () => {
    it('pass clean TypeScript', async () => {
        expect(await lint(app, 'clean.ts')).toEqual([]);
    });

    it('report the app guards, type-aware rules and React hooks in an app', async () => {
        const rules = await lint(app, 'Page.tsx');
        expect(rules).toEqual(
            expect.arrayContaining([
                'glass/no-platform-checks',
                'glass/no-chrome-styles',
                'glass/no-raw-controls',
                '@typescript-eslint/prefer-nullish-coalescing',
            ]),
        );
    });

    it('leave the guards to the kit, except the foreign-kit and DOM instanceof bans', async () => {
        const rules = await lint(kit, 'Page.tsx');
        expect(rules.filter((rule) => rule?.startsWith('glass/'))).toEqual([]);
        expect(rules).toContain('@typescript-eslint/prefer-nullish-coalescing');
        const guards = kit.find((config) => config.plugins?.glass);
        expect(guards?.rules?.['glass/no-foreign-ui']).toBe('error');
        expect(guards?.rules?.['glass/no-dom-instanceof']).toBe('error');
        expect(base.some((config) => config.plugins?.glass)).toBe(false);
    });

    it('forbid routers, data and state libraries in the kit', async () => {
        const rules = await lint(kit, 'kit-imports.ts');
        expect(rules.filter((rule) => rule === 'no-restricted-imports')).toHaveLength(5);
        expect(await lint(app, 'kit-imports.ts')).not.toContain('no-restricted-imports');
    });
});
