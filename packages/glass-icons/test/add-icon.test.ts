import {cpSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {afterEach, describe, expect, it} from 'vitest';

import {addIcon, creditInNotice, fromLucide} from '../scripts/add-icon.mjs';
import {SVG_ROOT, readDrawing} from '../scripts/build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// The shape of a lucide-static 1.x file.
const LUCIDE_BELL = `<!-- @license lucide-static v1.82.0 - ISC -->
<svg
  class="lucide lucide-bell"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M10.268 21a2 2 0 0 0 3.464 0" />
  <path
    d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"
  />
</svg>
`;

let scratch: string | undefined;
afterEach(() => {
    if (scratch) rmSync(scratch, {recursive: true, force: true});
    scratch = undefined;
});

const copyPackage = () => {
    scratch = mkdtempSync(path.join(tmpdir(), 'glass-icons-'));
    cpSync(path.join(root, 'icons'), path.join(scratch, 'icons'), {recursive: true});
    cpSync(path.join(root, 'NOTICE'), path.join(scratch, 'NOTICE'));
    return scratch;
};

describe('icon:add', () => {
    it('puts a Lucide drawing on the shared root, one shape per line', () => {
        const svg = fromLucide(LUCIDE_BELL, 'bell');
        expect(svg.split('\n').slice(0, 2)).toEqual([
            '<!-- Lucide "bell" 1.82.0, ISC: see NOTICE -->',
            SVG_ROOT,
        ]);
        expect(svg).toContain('  <path d="M10.268 21a2 2 0 0 0 3.464 0" />\n');
        expect(svg).not.toMatch(/class=|width="24"|stroke-width="2"/);
    });

    it('rejects artwork off the 24 px outline grid', () => {
        expect(() => fromLucide('<svg viewBox="0 0 16 16" fill="none"></svg>', 'x')).toThrow(
            /viewBox/,
        );
    });

    it('writes the drawing, lists it in icons.json and credits it in NOTICE', () => {
        const dir = copyPackage();
        const file = addIcon({
            root: dir,
            name: 'bell',
            symbol: 'bell',
            drawing: fromLucide(LUCIDE_BELL, 'bell'),
        });
        expect(readDrawing(file)).toMatch(/^<svg .*<\/svg>$/);
        const manifest = JSON.parse(readFileSync(path.join(dir, 'icons/icons.json'), 'utf8'));
        expect(manifest.drawings.bell).toEqual({symbol: 'bell', source: 'lucide:bell'});
        const drawings = Object.keys(manifest.drawings);
        expect(drawings).toEqual([...drawings].sort());
        const notice = readFileSync(path.join(dir, 'NOTICE'), 'utf8');
        expect(notice).toMatch(/ {2}bell\n {2}bot\n/);
        expect(() => addIcon({root: dir, name: 'bell', symbol: 'bell', drawing: ''})).toThrow(
            /already/,
        );
    });

    it('keeps NOTICE unchanged for a credited drawing', () => {
        const notice = readFileSync(path.join(root, 'NOTICE'), 'utf8');
        expect(creditInNotice(notice, 'tag')).toBe(notice);
    });
});
