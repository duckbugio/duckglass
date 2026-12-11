import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';

const root = join(import.meta.dirname, '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
    exports: Record<string, {import?: string} | string>;
};
// `./markdown` imports Prism's theme (CSS) from JavaScript: only the app's bundler loads that.
const BUNDLER_ONLY = new Set(['./markdown']);
const entries = Object.entries(pkg.exports).flatMap(([name, target]) => {
    const file = typeof target === 'string' ? target : target.import;
    return file?.endsWith('.js') && !BUNDLER_ONLY.has(name)
        ? [[name, join(root, file)] as const]
        : [];
});

/**
 * The built kit loads in plain Node, where no bundler wrote `import.meta.env` in: an app renders
 * pages on the server (DuckBug's landing) with the kit as an external dependency. Run after
 * `npm run build`: it reads `dist`, the code apps install.
 */
describe.runIf(existsSync(join(root, 'dist')))('the built kit in Node', () => {
    it.each(entries)('imports %s', (_name, file) => {
        const script = `const m = await import(${JSON.stringify(file)}); if (!Object.keys(m).length) throw new Error('empty');`;
        expect(() =>
            execFileSync(process.execPath, ['--input-type=module', '-e', script], {
                stdio: 'pipe',
            }),
        ).not.toThrow();
    });

    it('reads the build variables as unset', () => {
        const file = entries.find(([name]) => name === './platform')?.[1];
        const script = `const m = await import(${JSON.stringify(file)}); process.stdout.write(JSON.stringify([m.isTauriShell(), m.detectPlatform?.()]));`;
        const out = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
            encoding: 'utf8',
        });
        expect(JSON.parse(out)[0]).toBe(false);
    });
});
