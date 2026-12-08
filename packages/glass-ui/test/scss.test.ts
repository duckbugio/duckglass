import {compileString} from 'sass-embedded';
import {realpathSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {expect, it} from 'vitest';

// Vitest runs from the package root.
const root = process.cwd();
const nativeRoot = realpathSync(join(root, '../../node_modules/@duckbug/glass-native'));

it('exposes the scroll-edge, divider and scale helpers through /scss', () => {
    const {css} = compileString(
        `@use 'src/styles/mixins' as dg;
        .panel { mask-image: dg.scroll-edge-mask(bottom, 24px); @include dg.divider-edge(bottom); }`,
        {
            loadPaths: [root],
            // What a bundler does with the package's exports map.
            importers: [
                {
                    findFileUrl: (url) =>
                        url === '@duckbug/glass-native/scroll-edge.scss'
                            ? pathToFileURL(join(nativeRoot, 'styles/_scroll-edge.scss'))
                            : null,
                },
            ],
        },
    );
    expect(css).toMatch(/\.panel/);
    expect(css).toMatch(/mask-image/);
});
