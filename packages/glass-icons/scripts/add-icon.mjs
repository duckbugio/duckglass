// Imports one Lucide drawing into icons/, lists it in icons/icons.json and credits it in NOTICE.
//   npm run icon:add -- <lucide-name> <sf-symbol>            from lucide-static, pinned below
//   npm run icon:add -- <lucide-name> <sf-symbol> --file x.svg   from a downloaded drawing
// The drawing comes from a local lucide-static package when one is installed, else from the
// jsDelivr copy of the npm package. Run `npm run build` afterwards.
import {existsSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {SVG_ROOT, readDrawing} from './build.mjs';

// The Lucide release every drawing comes from; NOTICE names it.
export const LUCIDE_VERSION = '1.82.0';

const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SYMBOL = /^[a-z0-9]+(\.[a-z0-9]+)*$/;
const ELEMENT = /<([a-zA-Z]+)\b([^>]*?)\s*\/?>/g;

// Lucide's markup on duckglass's root (stroke 1.8, no size, no class), one shape per line.
// Throws when the drawing is not on Lucide's 24 px outline grid.
export function fromLucide(text, name, version = LUCIDE_VERSION) {
    const svg = text.replace(/<!--[\s\S]*?-->/g, '').trim();
    const open = /^<svg\b([^>]*)>/.exec(svg);
    if (!open || !svg.endsWith('</svg>')) throw new Error(`${name}: not an <svg> drawing`);
    const root = open[1].replace(/\s+/g, ' ');
    for (const expected of ['viewBox="0 0 24 24"', 'fill="none"', 'stroke="currentColor"'])
        if (!root.includes(expected)) throw new Error(`${name}: the root has no ${expected}`);
    const body = svg.slice(open[0].length, -'</svg>'.length);
    const shapes = [...body.matchAll(ELEMENT)].map(
        ([, tag, attributes]) => `  <${tag} ${attributes.replace(/\s+/g, ' ').trim()} />`,
    );
    if (!shapes.length) throw new Error(`${name}: the drawing has no shapes`);
    return `<!-- Lucide "${name}" ${version}, ISC: see NOTICE -->\n${SVG_ROOT}\n${shapes.join('\n')}\n</svg>\n`;
}

// Inserts `name` into the indented list of Lucide drawings in NOTICE, in order.
export function creditInNotice(notice, name) {
    const lines = notice.split('\n');
    const start = lines.findIndex((line) => line.includes('Lucide drawings used:')) + 2;
    if (start < 2) throw new Error('NOTICE has no "Lucide drawings used:" list');
    let end = start;
    while (/^ {2}\S/.test(lines[end] ?? '')) end += 1;
    const names = lines.slice(start, end).map((line) => line.trim());
    if (names.includes(name)) return notice;
    const sorted = [...names, name].sort().map((entry) => `  ${entry}`);
    return [...lines.slice(0, start), ...sorted, ...lines.slice(end)].join('\n');
}

// Writes icons/<name>.svg and adds it to icons/icons.json and NOTICE under `root`.
export function addIcon({root, name, symbol, drawing}) {
    if (!NAME.test(name)) throw new Error(`${name}: a Lucide name is kebab-case`);
    if (!SYMBOL.test(symbol)) throw new Error(`${symbol}: not an SF Symbol name`);
    const file = path.join(root, 'icons', `${name}.svg`);
    const manifestFile = path.join(root, 'icons/icons.json');
    const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
    if (existsSync(file) || manifest.drawings[name])
        throw new Error(`${name} is already in icons/`);
    writeFileSync(file, drawing);
    try {
        // The build's own validation: one grid, one stroke, plain shapes.
        readDrawing(file);
    } catch (error) {
        rmSync(file);
        throw error;
    }
    manifest.drawings = Object.fromEntries(
        Object.entries({...manifest.drawings, [name]: {symbol, source: `lucide:${name}`}}).sort(
            ([a], [b]) => (a < b ? -1 : 1),
        ),
    );
    writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
    const noticeFile = path.join(root, 'NOTICE');
    writeFileSync(noticeFile, creditInNotice(readFileSync(noticeFile, 'utf8'), name));
    return file;
}

async function lucideDrawing(name, file) {
    if (file) return readFileSync(file, 'utf8');
    try {
        const require = createRequire(import.meta.url);
        const manifest = require.resolve('lucide-static/package.json');
        const {version} = JSON.parse(readFileSync(manifest, 'utf8'));
        if (version === LUCIDE_VERSION)
            return readFileSync(path.join(path.dirname(manifest), 'icons', `${name}.svg`), 'utf8');
    } catch {
        // Not installed: take the published copy.
    }
    const url = `https://cdn.jsdelivr.net/npm/lucide-static@${LUCIDE_VERSION}/icons/${name}.svg`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${name}: ${url} answered ${response.status}`);
    return response.text();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const args = process.argv.slice(2);
    const fileIndex = args.indexOf('--file');
    const source = fileIndex === -1 ? undefined : args.splice(fileIndex, 2)[1];
    const [name, symbol] = args;
    if (!name || !symbol) {
        console.error('Usage: npm run icon:add -- <lucide-name> <sf-symbol> [--file drawing.svg]');
        process.exit(1);
    }
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const drawing = fromLucide(await lucideDrawing(name, source), name);
    const written = addIcon({root, name, symbol, drawing});
    console.info(
        `glass-icons: added ${path.relative(root, written)} (${symbol}); run npm run build`,
    );
}
