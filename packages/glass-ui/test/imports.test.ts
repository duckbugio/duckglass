import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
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
