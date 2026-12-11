import stylelint from 'stylelint';
import {describe, expect, it} from 'vitest';

import prettier from '../src/prettier.js';
import app from '../src/stylelint/app.js';
import kit from '../src/stylelint/kit.js';

async function warnings(config: typeof app, code: string, codeFilename = 'fixture.scss') {
    // No Prettier config file next to the fixture: pass the package's settings directly.
    const withPrettier = {
        ...config,
        rules: {...config.rules, 'prettier/prettier': [true, {...prettier, usePrettierrc: false}]},
    };
    const {results} = await stylelint.lint({
        code,
        config: withPrettier,
        codeFilename,
    });
    return results[0].warnings.map(({rule, text, line, column}) => ({rule, text, line, column}));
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
        ['.a {\n    font: 600 1.2rem/1.4 system-ui;\n}\n', 'glass/font-size-units'],
        ['.a {\n    font: small-caps large serif;\n}\n', 'glass/font-size-units'],
        ['.a {\n    min-height: 100dvh;\n}\n', 'glass/no-viewport-arithmetic'],
        ['.a {\n    height: 100svh;\n}\n', 'glass/no-viewport-arithmetic'],
        ['.g-root .card {\n    padding: 0;\n}\n', 'glass/no-kit-selectors'],
        ['.list :global(.dg-row) {\n    padding: 0;\n}\n', 'glass/no-kit-selectors'],
        ['.a {\n    color: var(--g-color-text-primary);\n}\n', 'glass/no-kit-tokens'],
        ['.a {\n    --g-color-base-brand: var(--dg-accent);\n}\n', 'glass/no-kit-tokens'],
        ['.a {\n    gap: var(--db-space-2);\n}\n', 'glass/no-kit-tokens'],
        [':root {\n    --dg-text-primary: var(--brand-ink);\n}\n', 'glass/no-kit-tokens'],
        ['.a {\n    padding-top: var(--dg-safe-top);\n}\n', 'glass/no-kit-tokens'],
        ['.a {\n    bottom: calc(var(--dg-native-tab-height) + 8px);\n}\n', 'glass/no-kit-tokens'],
        ['.a {\n    top: var(--dg-nav-height);\n}\n', 'glass/no-kit-tokens'],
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

    it('lets an app set the brand input, read kit tokens and reference SVG fragments', async () => {
        const code = `:root {
    --dg-accent: var(--brand-green);
    --dg-accent-dark: var(--brand-green-dark);
    --brand-gap: 12px;
}

.chart {
    gap: var(--brand-gap);

    color: var(--dg-text-primary);
    font: 600 15px/1.4 var(--dg-font-family);
    background: var(--dg-surface);
    mask: url(#fade);
}

.title {
    font: var(--dg-type-title);
}
`;
        expect(await warnings(app, code)).toEqual([]);
    });

    it('checks styles and class attributes of HTML pages', async () => {
        const html = `<!doctype html>
<html>
    <body class="g-root g-root_theme_light">
        <style>
            .a { position: fixed; color: #fff; }
        </style>
        <div style="padding-top: env(safe-area-inset-top)"></div>
    </body>
</html>
`;
        const {results} = await stylelint.lint({
            code: html,
            config: app,
            codeFilename: 'index.html',
        });
        const rules = results[0].warnings.map(({rule}) => rule);
        expect(rules).toEqual(
            expect.arrayContaining([
                'glass/no-position-fixed',
                'glass/no-raw-colors',
                'glass/no-safe-area-env',
                'glass/no-kit-selectors',
            ]),
        );
        expect(rules).not.toContain('prettier/prettier');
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
        const kitRules = await rulesOf(
            kit,
            '.dg-row {\n    --dg-line: var(--dg-separator);\n    padding: var(--dg-safe-top);\n}\n',
        );
        expect(kitRules.filter((rule) => rule?.startsWith('glass/'))).toEqual([]);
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

    it('takes corners only from the radius scale', async () => {
        const good =
            '.a {\n    border-radius: var(--dg-radius-md);\n}\n\n.b {\n    border-radius: 50%;\n}\n';
        expect(await rulesOf(app, good)).toEqual([]);
        const bad =
            '.a {\n    border-radius: 13px;\n}\n\n.b {\n    border-top-left-radius: 4px;\n}\n';
        expect(await rulesOf(app, bad)).toEqual(['glass/no-raw-radius', 'glass/no-raw-radius']);
        expect(await rulesOf(kit, bad)).toEqual([]);
    });

    it("refuses layers above 1 and bars lifted by the app's own offsets", async () => {
        const code = `.page {
    --app-header-lift: 96px;
}

.bar {
    position: sticky;
    bottom: var(--app-header-lift);
    z-index: 9999;
}

.badge {
    position: relative;
    z-index: 1;
}
`;
        expect(await rulesOf(app, code)).toEqual([
            'glass/no-chrome-offsets',
            'glass/no-chrome-offsets',
        ]);
        const kitTokens = '.bar {\n    position: sticky;\n    top: var(--dg-space-2);\n}\n';
        expect(await rulesOf(app, kitTokens)).toEqual([]);
    });

    it('refuse a CSS module class that only pads or offsets', async () => {
        const nudge = `.card {
    margin-top: var(--dg-space-2);
    padding: var(--dg-space-4);
}
`;
        const rules = async (code: string, file: string) =>
            (await warnings(app, code, file)).map(({rule}) => rule);
        expect(await rules(nudge, 'Debts.module.css')).toEqual(['glass/no-spacing-only-classes']);
        expect(await rules(nudge, 'debts.scss')).toEqual([]);
        const box = `.row {
    display: grid;
    padding: var(--dg-space-2);
    grid-template-columns: 1fr auto;
}
`;
        expect(await rules(box, 'Debts.module.css')).toEqual([]);
    });
});

describe('where a guard points', () => {
    it('marks every colour of a multi-line value at its own place', async () => {
        const code =
            '.a {\n    background:\n        linear-gradient(rgb(0 0 0 / 0.1), #fff),\n        rgb(1 2 3);\n}\n';
        const found = (await warnings(app, code)).filter(
            ({rule}) => rule === 'glass/no-raw-colors',
        );
        expect(found.map(({line, column}) => `${line}:${column}`)).toEqual(['3:25', '3:43', '4:9']);
    });
});
