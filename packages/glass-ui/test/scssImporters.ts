import {realpathSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

// Vitest runs from the package root.
const nativeRoot = realpathSync(join(process.cwd(), '../../node_modules/@duckbugio/glass-native'));

/** What a bundler does with the package's exports map. */
export const importers = [
    {
        findFileUrl: (url: string) =>
            url === '@duckbugio/glass-native/scroll-edge.scss'
                ? pathToFileURL(join(nativeRoot, 'styles/_scroll-edge.scss'))
                : null,
    },
];
