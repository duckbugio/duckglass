import stylelint from 'stylelint';
import {describe, expect, it} from 'vitest';

import prettier from '../src/prettier.js';
import app from '../src/stylelint/app.js';
import kit from '../src/stylelint/kit.js';

async function warnings(config: typeof app, code: string) {
    // No Prettier config file next to the fixture: pass the package's settings directly.
    const withPrettier = {
        ...config,
        rules: {...config.rules, 'prettier/prettier': [true, {...prettier, usePrettierrc: false}]},
    };
    const {results} = await stylelint.lint({
        code,
        config: withPrettier,
        codeFilename: 'fixture.scss',
    });
    return results[0].warnings.map(({rule, text}) => ({rule, text}));
}

const rulesOf = async (config: typeof app, code: string) =>
    (await warnings(config, code)).map(({rule}) => rule);

describe('stylelint guards', () => {
    it('pass styles built from tokens', async () => {
        const code = `.card {
    padding: var(--dg-space-3);

    color: var(--dg-text-primary);
    font-size: 15px;
    background: color-mix(in oklab, var(--dg-accent) 12%, transparent);
}

@media (hover: hover) {
    .card:hover {
        background: var(--dg-interaction-hover);
    }
}
`;
        expect(await warnings(app, code)).toEqual([]);
    });

    it.each([
        ['.a {\n    color: #fff;\n}\n', 'glass/no-raw-colors'],
        ['.a {\n    background: rgb(0 0 0 / 50%);\n}\n', 'glass/no-raw-colors'],
        ['$brand: #2f6fed;\n', 'glass/no-raw-colors'],
        ['.a {\n    padding-bottom: env(safe-area-inset-bottom);\n}\n', 'glass/no-safe-area-env'],
        ['.a {\n    height: calc(100dvh - 44px);\n}\n', 'glass/no-viewport-arithmetic'],
        ['.a {\n    width: 100vw;\n}\n', 'glass/no-viewport-arithmetic'],
        ['.a {\n    position: fixed;\n}\n', 'glass/no-position-fixed'],
        ['.a:hover {\n    opacity: 0.8;\n}\n', 'glass/hover-in-hover-media'],
        ['.a {\n    &:hover {\n        opacity: 0.8;\n    }\n}\n', 'glass/hover-in-hover-media'],
        ['.a {\n    font-size: 1.2rem;\n}\n', 'glass/font-size-units'],
        ['.a {\n    font-size: small;\n}\n', 'glass/font-size-units'],
    ])('rejects in an app: %s', async (code, rule) => {
        expect(await rulesOf(app, code)).toContain(rule);
    });

    it('accepts hover nested in a hover media query and px or token font sizes', async () => {
        const code = `@media (hover: hover) and (pointer: fine) {
    .a {
        &:hover {
            opacity: 0.8;
        }
    }
}

.b {
    font-size: var(--dg-type-body);
}

.c {
    font-size: calc(17px * var(--dg-text-scale));
}
`;
        expect(await warnings(app, code)).toEqual([]);
    });

    it('lets the kit define colours, safe areas and fixed layers but keeps hover and font sizes', async () => {
        const code = `.layer {
    position: fixed;

    width: 100vw;
    padding-bottom: env(safe-area-inset-bottom);

    color: #fff;
}

.a:hover {
    opacity: 0.8;
}
`;
        expect(await rulesOf(kit, code)).toEqual(['glass/hover-in-hover-media']);
    });

    it('keeps the inherited Gravity rules and Prettier formatting', async () => {
        const rules = await rulesOf(
            app,
            '.a { color: red; border-top: 1px solid var(--dg-line); }\n',
        );
        expect(rules).toEqual(
            expect.arrayContaining([
                'color-named',
                'declaration-property-value-disallowed-list',
                'prettier/prettier',
            ]),
        );
    });
});
