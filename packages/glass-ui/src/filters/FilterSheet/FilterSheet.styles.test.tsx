import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {compileString} from 'sass-embedded';
import {expect, it} from 'vitest';

const compile = (source: string) =>
    compileString(source, {
        loadPaths: [process.cwd()],
        // The plugin's stylesheet is a package export, as the app's Vite build resolves it.
        importers: [
            {
                findFileUrl: (url) =>
                    url.startsWith('@duckbugio/')
                        ? pathToFileURL(createRequire(import.meta.url).resolve(url))
                        : null,
            },
        ],
    }).css;

const rule = (css: string, selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`${escaped}\\s*\\{([^{}]*)`).exec(css)?.[1] ?? '';
};

it('marks the chosen rows of a several-choice sheet with a checkmark, the others with nothing', () => {
    const css = compile(`@use 'src/filters/FilterSheet/FilterSheet';`);
    const box = rule(css, '.dg-filter-sheet input[type=checkbox] ~ .dg-filter-option-mark');
    expect(box).toMatch(/border: 0/);
    expect(box).toMatch(/color: transparent/);
    expect(box).toMatch(/background: transparent/);
    const chosen = rule(
        css,
        '.dg-filter-sheet input[type=checkbox]:checked ~ .dg-filter-option-mark',
    );
    expect(chosen).toMatch(/color: var\(--dg-fill-accent\)/);
    expect(chosen).toMatch(/background: transparent/);
});

it('keeps the checkbox in a desktop menu', () => {
    const css = compile(`@use 'src/filters/FilterSheet/filterOptions';`);
    expect(rule(css, 'input[type=checkbox] ~ .dg-filter-option-mark')).toMatch(/border: 1px solid/);
});
