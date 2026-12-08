import {readFileSync, readdirSync, statSync} from 'node:fs';
import {dirname, join, relative} from 'node:path';
import {describe, expect, it} from 'vitest';

const root = join(import.meta.dirname, '..');

/** Packages the kit must never import: routing, data fetching, state stores and app-only tooling. */
const FORBIDDEN = [
    'react-router',
    'react-router-dom',
    '@tanstack/react-query',
    'effector',
    'effector-react',
    'lottie-react',
    'lottie-web',
    'bem-cn-lite',
    'axios',
    'zod',
];

const SOURCE = /\.(ts|tsx|js|mjs|scss)$/;

function listFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
            return listFiles(path);
        }
        return SOURCE.test(name) ? [path] : [];
    });
}

function importedSpecifiers(code: string): string[] {
    const pattern =
        /(?:from\s+|import\s*\(\s*|import\s+|require\(\s*|@use\s+|@forward\s+)['"]([^'"]+)['"]/g;
    return [...code.matchAll(pattern)].map((match) => match[1]);
}

function isForbidden(specifier: string): boolean {
    return FORBIDDEN.some((name) => specifier === name || specifier.startsWith(`${name}/`));
}

describe('glass-ui import boundary', () => {
    it('imports no router, data or app-only packages from src', () => {
        const offenders = listFiles(join(root, 'src')).flatMap((file) =>
            importedSpecifiers(readFileSync(file, 'utf8'))
                .filter(isForbidden)
                .map((specifier) => `${relative(root, file)}: ${specifier}`),
        );
        expect(offenders).toEqual([]);
    });

    it('names `index` when importing a folder that shares a name with a bundle', () => {
        // dist holds both `page.js` (the bundle) and `page/index.d.ts`: a bare `'../page'` in a
        // declaration resolves to the bundle for apps with `allowJs`, and its types turn to `any`.
        const bundleFolders = new Set(
            readdirSync(join(root, 'src/entries')).map((name) =>
                join(root, 'src', name.replace(/\.ts$/, '')),
            ),
        );
        const offenders = listFiles(join(root, 'src')).flatMap((file) =>
            importedSpecifiers(readFileSync(file, 'utf8'))
                .filter((specifier) => specifier.startsWith('.'))
                .filter((specifier) => bundleFolders.has(join(dirname(file), specifier)))
                .map((specifier) => `${relative(root, file)}: ${specifier}`),
        );
        expect(offenders).toEqual([]);
    });

    it('imports stylesheets from components, not from re-export modules', () => {
        // The library build drops a module that only re-exports, and a stylesheet imported there
        // goes with it: the classes would be missing from dist/styles.css.
        const reexportOnly = (code: string) =>
            code
                .replace(/\/\/.*$/gm, '')
                .split(';')
                .map((statement) => statement.trim())
                .filter(Boolean)
                .every((statement) => /^(export\s[\s\S]*\sfrom\s|import\s+['"])/.test(statement));
        const offenders = listFiles(join(root, 'src'))
            .filter((file) => !file.includes('/entries/') && /\.tsx?$/.test(file))
            .filter((file) => {
                const code = readFileSync(file, 'utf8');
                return /^import\s+['"][^'"]+\.s?css['"]/m.test(code) && reexportOnly(code);
            })
            .map((file) => relative(root, file));
        expect(offenders).toEqual([]);
    });

    it('declares none of them as dependencies', () => {
        const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as Record<
            string,
            Record<string, string> | undefined
        >;
        const declared = ['dependencies', 'peerDependencies', 'optionalDependencies'].flatMap(
            (field) => Object.keys(manifest[field] ?? {}),
        );
        expect(declared.filter(isForbidden)).toEqual([]);
    });
});
