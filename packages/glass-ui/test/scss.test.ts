import {compileString} from 'sass-embedded';
import {realpathSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {expect, it} from 'vitest';

// Vitest runs from the package root.
const root = process.cwd();
const nativeRoot = realpathSync(join(root, '../../node_modules/@duckbugio/glass-native'));
// What a bundler does with the package's exports map.
const importers = [
    {
        findFileUrl: (url: string) =>
            url === '@duckbugio/glass-native/scroll-edge.scss'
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

it('gives every settings page the same top clearance under the header', () => {
    const {css} = compileString(`@use 'src/settings/SettingsHub/SettingsHub';`, {
        loadPaths: [root],
        importers,
    });
    const hub = css.match(/^\.dg-settings-hub\s*\{([^{}]*)\}/m)?.[1] ?? '';
    expect(hub).toMatch(/padding-top:\s*var\(--dg-space-4\)/);
    // A settings layer gets no second, sheet-only clearance.
    expect(css).not.toMatch(/\.dg-detail-sheet__body\s*>\s*\.dg-settings-hub/);
});

it('sets a desktop settings page in a readable column, clear of the window edges', () => {
    const {css} = compileString(`@use 'src/settings/SettingsHub/SettingsHub';`, {
        loadPaths: [root],
        importers,
    });
    const desktop = css.match(/@media \(min-width: 769px\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';
    expect(desktop).toMatch(/\.dg-settings-hub:not\(/);
    expect(desktop).toMatch(/max-width:\s*calc\(720px/);
    expect(desktop).toMatch(/margin-inline:\s*auto/);
    expect(desktop).toMatch(/padding-inline:\s*var\(--dg-space-6\)/);
});

it("keeps a sheet's close control trailing when Back leads a nested step", () => {
    for (const entry of ['src/core/core', 'src/styles/globals']) {
        const {css} = compileString(`@use '${entry}';`, {loadPaths: [root], importers});
        const leading = [
            ...css.matchAll(/([^{}]+)\{[^{}]*inset-inline:\s*(?!\s|auto)[^;]*\sauto;?[^{}]*\}/g),
        ]
            .map(([, selector]) => selector)
            .filter((selector) => /\.dg-dialog__close\s*$/.test(selector.trim()));
        expect(leading.length, entry).toBeGreaterThan(0);
        for (const selector of leading)
            expect(selector).toMatch(/:not\(:has\(> \.dg-dialog__back\)\)/);
    }
});

it('paints a warning text in the warning hue, not the accent', () => {
    const {css} = compileString(`@use 'src/core/core';`, {loadPaths: [root], importers});
    expect(css).toMatch(/\.dg-text--warning\s*\{\s*color:\s*var\(--dg-text-warning\)/);
});

it('runs a phone list and its scroll area to the screen edges', () => {
    const table = compileString(`@use 'src/components/RecordTable/RecordTable';`, {
        loadPaths: [root],
        importers,
    }).css;
    const bleeds = [...table.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
        ([, head, body]) => /dg-record-table/.test(head) && /margin-inline:\s*calc\(-1/.test(body),
    );
    expect(bleeds.length).toBeGreaterThan(0);
    for (const [head] of bleeds) expect(head).not.toMatch(/dg-page-content/);

    const frame = compileString(`@use 'src/page/PageFrame';`, {loadPaths: [root], importers}).css;
    expect(frame).toMatch(
        /\.dg-rail-layout__main > \.dg-scroll-area\s*\{\s*margin-inline:\s*calc\(var\(--dg-page-inset\) \* -1\)/,
    );
    expect(frame).toMatch(/\.dg-scroll-area \.dg-page-content\s*\{\s*margin-inline:\s*0/);
});

it("fades a sheet's scroll area into the sheet, not the page canvas", () => {
    const {css} = compileString(`@use 'src/page/PageFrame';`, {loadPaths: [root], importers});
    expect(css).toMatch(
        /\.dg-modal__surface\)\s*\.dg-scroll-area\s*\{\s*--dg-scroll-edge-color:\s*var\(--dg-surface-solid\)/,
    );
    expect(css).toMatch(
        /\.dg-scroll-area::after\s*\{[^}]*background:\s*var\(--dg-scroll-edge-color, var\(--dg-canvas\)\)/,
    );
});
