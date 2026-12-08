import {compileString} from 'sass-embedded';
import {realpathSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {expect, it} from 'vitest';

// Vitest runs from the package root.
const root = process.cwd();
const nativeRoot = realpathSync(join(root, '../../node_modules/@duckbug/glass-native'));
// What a bundler does with the package's exports map.
const importers = [
    {
        findFileUrl: (url: string) =>
            url === '@duckbug/glass-native/scroll-edge.scss'
                ? pathToFileURL(join(nativeRoot, 'styles/_scroll-edge.scss'))
                : null,
    },
];

it('exposes the scroll-edge, divider and scale helpers through /scss', () => {
    const {css} = compileString(
        `@use 'src/styles/mixins' as dg;
        .panel { mask-image: dg.scroll-edge-mask(bottom, 24px); @include dg.divider-edge(bottom); }`,
        {
            loadPaths: [root],
            importers,
        },
    );
    expect(css).toMatch(/\.panel/);
    expect(css).toMatch(/mask-image/);
});

it('declares the default accent on the root alone, so nested .dg-root elements inherit the app accent', () => {
    const {css} = compileString(`@use 'src/core/core';`, {loadPaths: [root], importers});
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , body]) =>
        /(^|[;\s])--dg-accent\s*:/.test(body),
    );
    expect(rules.map(([, selector]) => selector.replace(/\/\*[\s\S]*?\*\//g, '').trim())).toEqual([
        ':where(:root)',
    ]);
});

it('derives both stops of the primary action gradients from the accent', () => {
    for (const mode of ['light', 'dark']) {
        const {css} = compileString(
            `@use 'src/styles/actionMaterial' as material; .x { @include material.${mode}; }`,
            {loadPaths: [root]},
        );
        const gradients = [...css.matchAll(/--dg-(?:action|action-hover|counter)-bg:([^;]+);/g)];
        expect(gradients.length).toBeGreaterThan(0);
        for (const [, value] of gradients) {
            // White sheens and black or white shading aside, every colour comes from the accent.
            const brand = value
                .replace(/rgb\(255 255 255 \/ [\d.]+\)/g, '')
                .replace(/#(?:000|fff)\b/g, '');
            expect(brand).not.toMatch(/rgb\(|#[0-9a-f]{3,8}\b/i);
            expect(value).toMatch(/oklch\(from var\(--dg-accent-tone\)/);
        }
    }
});

it('mixes every accent shade from the accent tone', () => {
    const {css} = compileString(`@use 'src/styles/globals';`, {loadPaths: [root], importers});
    const shades = [...css.matchAll(/--dg-accent-\d+-solid:([^;]+);/g)];
    expect(shades.length).toBeGreaterThan(20);
    for (const [, value] of shades) expect(value).toMatch(/var\(--dg-accent-tone\)/);
});

it('lets a record row shrink, so a long title ellipsizes and keeps the token beside it', () => {
    const {css} = compileString(`@use 'src/components/RecordTable/RecordTable';`, {
        loadPaths: [root],
        importers,
    });
    for (const selector of ['.dg-record', '.dg-record__main']) {
        const rule = new RegExp(
            `(^|\\})\\s*${selector.replace('.', '\\.')}\\s*\\{([^{}]*)\\}`,
        ).exec(css);
        expect(rule?.[2], selector).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\)/);
    }
});
