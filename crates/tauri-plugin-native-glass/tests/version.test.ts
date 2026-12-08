// One version for everything (docs/ARCHITECTURE.md section 2): the crate, its guest SDK and every
// published npm package of the repository share one vX.Y.Z tag.
import {readFileSync, readdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {expect, it} from 'vitest';

const crate = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = path.resolve(crate, '../..');

const readJson = (file: string) => JSON.parse(readFileSync(file, 'utf8'));

/** `version = "…"` of the `[package]` table. */
const cargoVersion = (file: string): string | undefined => {
    const text = readFileSync(file, 'utf8');
    const table = /^\[package\]\s*$([\s\S]*?)(?=^\[)/m.exec(text)?.[1] ?? '';
    return /^version\s*=\s*"([^"]+)"/m.exec(table)?.[1];
};

it('gives the crate and its guest SDK one version', () => {
    expect(readJson(path.join(crate, 'package.json')).version).toBe(
        cargoVersion(path.join(crate, 'Cargo.toml')),
    );
});

it('gives every published npm package the version of the crate', () => {
    const version = cargoVersion(path.join(crate, 'Cargo.toml'));
    const packages = readdirSync(path.join(root, 'packages'), {withFileTypes: true})
        .filter((entry) => entry.isDirectory())
        .map((entry) => path.join(root, 'packages', entry.name, 'package.json'))
        .flatMap((file) => {
            try {
                return [readJson(file)];
            } catch {
                return [];
            }
        })
        .filter((manifest) => !manifest.private);
    expect(packages.length).toBeGreaterThan(0);
    for (const manifest of packages)
        expect(`${manifest.name}@${manifest.version}`).toBe(`${manifest.name}@${version}`);
});
