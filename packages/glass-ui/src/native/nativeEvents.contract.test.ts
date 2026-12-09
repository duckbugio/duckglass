import {readFileSync, readdirSync, realpathSync} from 'node:fs';
import {join} from 'node:path';
import {expect, it} from 'vitest';

// The plugin's native side announces sheet and menu events by name into the page; a guest that
// listens under another name never hears them (a guarded sheet then ignored the swipe down).
const nativeRoot = join(
    realpathSync(join(process.cwd(), '../../node_modules/@duckbugio/glass-native')),
    'native',
);
const dispatched = new Set(
    readdirSync(nativeRoot)
        .filter((file) => file.endsWith('.m'))
        .flatMap((file) => [
            ...readFileSync(join(nativeRoot, file), 'utf8').matchAll(
                /['"](native-glass:[a-z-]+)['"]/g,
            ),
        ])
        .map(([, name]) => name),
);
const listened = (file: string) =>
    [
        ...readFileSync(join(process.cwd(), file), 'utf8').matchAll(
            /window\.addEventListener\('(native-glass:[a-z-]+)'/g,
        ),
    ].map(([, name]) => name);

it('listens only to events the native side dispatches', () => {
    expect(dispatched.has('native-glass:sheet-dismiss-requested')).toBe(true);
    const names = listened('src/native/NativePresentation.tsx');
    expect(names).toContain('native-glass:sheet-dismiss-requested');
    for (const name of names) expect(dispatched).toContain(name);
});
