// Writes packages/glass-config/template-references.json: the SHA-256 of every capture in
// templates/app/design/references, which `glass doctor` refuses in an app's own references.
// Run after recapturing the template; a glass-config test fails while the list is stale.
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const folder = join(root, 'templates/app/design/references');
const files = (dir) =>
    readdirSync(dir, {withFileTypes: true}).flatMap((entry) =>
        entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
    );
const sha256 = [
    ...new Set(
        files(folder)
            .filter((file) => /\.(?:png|jpe?g|webp)$/i.test(file))
            .map((file) => createHash('sha256').update(readFileSync(file)).digest('hex')),
    ),
].sort();
writeFileSync(
    join(root, 'packages/glass-config/template-references.json'),
    `${JSON.stringify({sha256}, null, 2)}\n`,
);
console.log(`${sha256.length} template captures`);
