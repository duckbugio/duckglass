import {compileString} from 'sass-embedded';
import {realpathSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {expect, it} from 'vitest';

// Vitest runs from the package root.
const root = process.cwd();
const nativeRoot = realpathSync(join(root, '../../node_modules/@duckbugio/glass-native'));
// What a bundler does with the kit's exports map.
const importers = [
    {
        findFileUrl: (url: string) =>
            url === '@duckbugio/glass-native/scroll-edge.scss'
                ? pathToFileURL(join(nativeRoot, 'styles/_scroll-edge.scss'))
                : null,
    },
];

it('gives the phone shell the page side insets the desktop shell zeroes for itself', () => {
    const {css} = compileString(`@use 'src/styles/shell';`, {loadPaths: [root], importers});
    const mobile = [...css.matchAll(/@media \(max-width: [^)]+\)\s*\{([\s\S]*?)\n\}/g)]
        .map(([, body]) => body)
        .flatMap((body) => [...body.matchAll(/\.dg-app-shell--mobile\s*\{([^{}]*)\}/g)])
        .map(([, declarations]) => declarations);
    // Without these, a folded Duo's bar covers the right edge of every phone page.
    expect(mobile.some((body) => /--dg-safe-left:\s*inherit/.test(body))).toBe(true);
    expect(mobile.some((body) => /--dg-safe-right:\s*inherit/.test(body))).toBe(true);
    expect(css).toMatch(/\.dg-app-shell\s*\{[^{}]*--dg-safe-right:\s*0px/);
});
