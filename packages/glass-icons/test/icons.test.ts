import {mkdtempSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {describe, expect, it} from 'vitest';

import {SVG_ROOT, collectIcons, readDrawing} from '../scripts/build.mjs';
import {type GlassIcon, defineIcon, iconNames, icons} from '../src/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MEANINGS = [
    'create',
    'search',
    'filter',
    'filterClear',
    'settings',
    'more',
    'close',
    'back',
    'refresh',
    'edit',
    'delete',
    'copy',
    'share',
    'open',
];

const all = Object.entries(icons) as Array<[string, GlassIcon]>;

describe('icon set', () => {
    it('names every shared meaning', () => {
        for (const meaning of MEANINGS) expect(icons).toHaveProperty(meaning);
        expect(icons.create.symbol).toBe('plus');
        expect(icons.close.symbol).toBe('xmark');
        expect(icons.settings.symbol).toBe('gearshape');
        expect(icons.more.symbol).toBe('ellipsis');
        expect(icons.back.symbol).toBe('chevron.left');
        expect(icons.filter.symbol).toBe('line.3.horizontal.decrease');
        expect(icons.delete.svg).toBe(icons.trash2.svg);
    });

    it('lists every icon once, under its own name', () => {
        expect([...iconNames].sort()).toEqual(all.map(([key]) => key).sort());
        for (const [key, icon] of all) expect(icon.name).toBe(key);
    });

    it.each(all)('%s is a 24 px stroked drawing with an SF Symbol', (_, icon) => {
        const document = new DOMParser().parseFromString(icon.svg, 'image/svg+xml');
        const svg = document.documentElement;
        expect(svg.nodeName).toBe('svg');
        expect(document.querySelector('parsererror')).toBeNull();
        expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
        expect(svg.getAttribute('stroke')).toBe('currentColor');
        expect(svg.getAttribute('stroke-width')).toBe('1.8');
        expect(svg.children.length).toBeGreaterThan(0);
        expect(icon.symbol).toMatch(/^[a-z0-9]+(\.[a-z0-9]+)*$/);
    });

    it('generates self-contained modules, so unused icons are dropped by a bundler', () => {
        const folder = path.join(root, 'src/generated/icons');
        const files = readdirSync(folder);
        expect(files).toHaveLength(all.length);
        for (const file of files) {
            const source = readFileSync(path.join(folder, file), 'utf8');
            const imports = source.match(/^import .*$/gm) ?? [];
            expect(imports.every((line) => line.startsWith('import type '))).toBe(true);
        }
        const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as {
            sideEffects: boolean;
        };
        expect(pkg.sideEffects).toBe(false);
    });

    it('credits every Lucide drawing it ships in NOTICE', () => {
        const notice = readFileSync(path.join(root, 'NOTICE'), 'utf8');
        expect(notice).toContain('ISC License');
        expect(notice).toContain('Copyright (c) 2026 Lucide Icons and Contributors');
        const {entries} = collectIcons();
        for (const {source} of entries) {
            if (source.startsWith('lucide:'))
                expect(notice).toContain(source.slice('lucide:'.length));
        }
    });
});

describe('source drawings', () => {
    const write = (body: string) => {
        const file = path.join(mkdtempSync(path.join(tmpdir(), 'glass-icons-')), 'icon.svg');
        writeFileSync(file, body);
        return file;
    };

    it('accept the shared root and plain shapes, minified', () => {
        const file = write(
            `<!-- note -->\n${SVG_ROOT}\n  <path d="M1 1h2" />\n  <circle cx="1" cy="2" r="3" />\n</svg>\n`,
        );
        expect(readDrawing(file)).toBe(
            `${SVG_ROOT}<path d="M1 1h2"/><circle cx="1" cy="2" r="3"/></svg>`,
        );
    });

    it('reject another grid or stroke, and anything but shapes', () => {
        expect(() => readDrawing(write('<svg viewBox="0 0 16 16"><path d="M1 1"/></svg>'))).toThrow(
            'root',
        );
        expect(() => readDrawing(write(`${SVG_ROOT}<text>a</text></svg>`))).toThrow('plain shape');
        expect(() => readDrawing(write(`${SVG_ROOT}<path d="M1 1" onclick="x()"/></svg>`))).toThrow(
            'attribute onclick',
        );
    });
});

describe('defineIcon', () => {
    const svg = `${SVG_ROOT}<path d="M4 4h16"/></svg>`;

    it('returns a frozen icon', () => {
        const icon = defineIcon({name: 'invoice', svg: `  ${svg}\n`, symbol: 'doc.text'});
        expect(icon).toEqual({
            name: 'invoice',
            svg,
            attrs: expect.objectContaining({viewBox: '0 0 24 24', stroke: 'currentColor'}),
            body: '<path d="M4 4h16"/>',
            symbol: 'doc.text',
        });
        expect(Object.isFrozen(icon)).toBe(true);
        expect(defineIcon({name: 'mark', svg, symbol: ''}).symbol).toBe('');
    });

    it('rejects artwork that is not one 24 px svg, scripts and bad symbols', () => {
        expect(() => defineIcon({name: '', svg, symbol: 'x'})).toThrow('name');
        expect(() => defineIcon({name: 'a', svg: '<path d="M1 1"/>', symbol: 'x'})).toThrow('svg');
        expect(() =>
            defineIcon({name: 'a', svg: '<svg viewBox="0 0 16 16"></svg>', symbol: 'x'}),
        ).toThrow('svg');
        expect(() =>
            defineIcon({
                name: 'a',
                svg: '<svg viewBox="0 0 24 24"><script>alert(1)</script></svg>',
                symbol: 'x',
            }),
        ).toThrow('scripts');
        expect(() => defineIcon({name: 'a', svg, symbol: 'Gear Shape'})).toThrow('SF Symbol');
    });
});

describe('root attributes and body', () => {
    it('rebuild the same drawing as an element', () => {
        for (const icon of Object.values(icons)) {
            const attrs = Object.entries(icon.attrs)
                .map(([name, value]) => ` ${name}="${value}"`)
                .join('');
            expect(`<svg xmlns="http://www.w3.org/2000/svg"${attrs}>${icon.body}</svg>`).toBe(
                icon.svg,
            );
        }
    });
});
