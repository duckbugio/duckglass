import {compileString} from 'sass-embedded';
import {realpathSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {expect, it} from 'vitest';

// Vitest runs from the package root.
const root = process.cwd();
const nativeRoot = realpathSync(join(root, '../../node_modules/@duckbugio/glass-native'));
const importers = [
    {
        findFileUrl: (url: string) =>
            url === '@duckbugio/glass-native/scroll-edge.scss'
                ? pathToFileURL(join(nativeRoot, 'styles/_scroll-edge.scss'))
                : null,
    },
];
const compile = (entry: string) =>
    compileString(`@use 'src/styles/${entry}';`, {loadPaths: [root], importers}).css;
const rule = (css: string, selector: RegExp) =>
    [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, head]) => selector.test(head.replace(/\s+/g, ' ')))
        .map(([, , body]) => body);

it('keeps the web phone header fade off the filter strip, under a layer below the chips', () => {
    const css = compile('shell');
    const header = rule(css, /:has\(.*dg-filter-bar.*\) \.dg-mobile-header::before/);
    expect(header.some((body) => /inset-block-end:\s*0/.test(body))).toBe(true);
    const page = rule(css, /\.dg-rail-layout__main:has\(.*dg-filter-bar.*\)::before/);
    // Below the strip (z-index 6), above the rows.
    expect(page.some((body) => /z-index:\s*5/.test(body))).toBe(true);
});

it('leads the phone title once the trailing group outgrows the leading control', () => {
    const css = compile('mobileHeader');
    const title = rule(css, /:nth-child\(3\)\) \.dg-mobile-header-title/);
    expect(title.some((body) => /justify-self:\s*start/.test(body))).toBe(true);
});
