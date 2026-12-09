import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {expect, it} from 'vitest';
import {sha256, templateReferenceHashes} from '../src/doctorScreens.js';

const FOLDER = fileURLToPath(new URL('../../../templates/app/design/references', import.meta.url));
const files = (dir: string): string[] =>
    readdirSync(dir, {withFileTypes: true}).flatMap((entry) =>
        entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
    );

it('ships the hash of every template capture (node scripts/reference-hashes.mjs)', () => {
    const shipped = templateReferenceHashes();
    const current = new Set(
        files(FOLDER)
            .filter((file) => /\.(?:png|jpe?g|webp)$/i.test(file))
            .map(sha256),
    );
    expect([...current].filter((hash) => !shipped.has(hash))).toEqual([]);
    expect([...shipped].filter((hash) => !current.has(hash))).toEqual([]);
});
