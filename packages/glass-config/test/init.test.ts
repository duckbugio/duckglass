import {
    cpSync,
    existsSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    statSync,
    writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {run} from '../src/cli.js';
import {init, slugOf} from '../src/init.js';

const TEMPLATE = fileURLToPath(new URL('../../../templates/app', import.meta.url));
const SKIP = new Set(['node_modules', 'dist', 'target', 'build', 'Externals', 'assets', 'icons']);

let root: string;
beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'glass-init-'));
    cpSync(TEMPLATE, root, {
        recursive: true,
        filter: (source) => !SKIP.has(source.split('/').at(-1) ?? '') && !source.endsWith('.png'),
    });
});
afterEach(() => rmSync(root, {recursive: true, force: true}));

/** Every text file of the copy, relative to it. */
const files = (dir = root): string[] =>
    readdirSync(dir).flatMap((entry) => {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) return files(path);
        return /\.(json|ts|tsx|html|toml|rs|yml|pbxproj|xcscheme|mm|h)$|Podfile$/.test(entry)
            ? [relative(root, path)]
            : [];
    });
const read = (file: string) => readFileSync(join(root, file), 'utf8');

describe('glass init', () => {
    it('renames the template in every place the name and the bundle id live', () => {
        const changed = init(root, {name: 'Kvitno Books', id: 'com.example.kvitno'});
        expect(changed).toEqual(
            expect.arrayContaining([
                'package.json',
                'src-tauri/tauri.conf.json',
                'index.html',
                'src/manifest.ts',
                'src-tauri/Cargo.toml',
                'src-tauri/Cargo.lock',
                'src-tauri/src/main.rs',
                'src-tauri/gen/apple/project.yml',
            ]),
        );
        const conf = JSON.parse(read('src-tauri/tauri.conf.json'));
        expect(conf).toMatchObject({
            productName: 'Kvitno Books',
            mainBinaryName: 'Kvitno Books',
            identifier: 'com.example.kvitno',
        });
        expect(conf.app.windows[0].title).toBe('Kvitno Books');
        expect(JSON.parse(read('package.json')).name).toBe('kvitno-books');
        expect(read('index.html')).toContain('<title>Kvitno Books</title>');
        expect(read('index.html')).toContain('<noscript>Kvitno Books needs JavaScript.</noscript>');
        expect(read('src/manifest.ts')).toMatch(/app: \{[^}]*name: 'Kvitno Books'/);
        expect(read('src-tauri/Cargo.toml')).toMatch(/\[package\]\nname = "kvitno-books"/);
        expect(read('src-tauri/Cargo.toml')).toContain('name = "kvitno_books_lib"');
        expect(read('src-tauri/src/main.rs')).toContain('kvitno_books_lib::run()');
        // The lock's root package follows, so Cargo keeps the locked (patched) sources.
        expect(read('src-tauri/Cargo.lock')).toMatch(/\[\[package\]\]\nname = "kvitno-books"\n/);
        expect(read('src-tauri/Cargo.lock')).not.toMatch(/name = "glass-app"/);
        expect(existsSync(join(root, 'src-tauri/gen/apple/kvitno-books.xcodeproj'))).toBe(true);
        expect(existsSync(join(root, 'src-tauri/gen/apple/kvitno-books_iOS/Info.plist'))).toBe(
            true,
        );
        expect(read('src-tauri/gen/apple/project.yml')).toMatch(/^name: kvitno-books$/m);
        expect(read('src-tauri/gen/apple/kvitno-books.xcodeproj/project.pbxproj')).toContain(
            'PRODUCT_BUNDLE_IDENTIFIER = com.example.kvitno;',
        );
        // Nothing of the template's identity is left in a text file.
        for (const file of files()) {
            const text = read(file);
            expect(text, file).not.toMatch(/glass-app|glass_app|io\.duckbug\.glass\.template/);
            if (!file.startsWith('src/sections') && !file.startsWith('src/locales'))
                expect(text, file).not.toMatch(/\bBilling\b/);
        }
    });

    it("clears the template's captures and links the kit's references at the installed tag", () => {
        writeFileSync(join(root, 'design/references/list-detail-sheet/list-web-light.png'), 'png');
        init(root, {name: 'Kvitno Books', id: 'com.example.kvitno'});
        expect(existsSync(join(root, 'design/references/list-detail-sheet'))).toBe(false);
        const readme = read('design/references/README.md');
        expect(readme).toContain("Kvitno Books's own captures");
        expect(readme).toMatch(
            /duckglass\/tree\/v\d+\.\d+\.\d+\/templates\/app\/design\/references/,
        );
    });

    it('refuses a bundle id that is not reverse DNS', () => {
        expect(() => init(root, {name: 'App', id: 'app'})).toThrow(/reverse-DNS/);
        const lines: string[] = [];
        expect(run(['init', '--root', root, '--name', 'App'], (line) => lines.push(line))).toBe(1);
    });

    it('makes a slug of any name', () => {
        expect(slugOf('My  App_2')).toBe('my-app-2');
        expect(slugOf('Café Ödeme')).toBe('cafe-odeme');
        expect(slugOf('Квитно!')).toBe('');
    });

    it('asks for --slug when the name has no Latin letters', () => {
        expect(() => init(root, {name: 'Квитно', id: 'com.example.kvitno'})).toThrow(
            /no Latin letters.*--slug/,
        );
        const lines: string[] = [];
        const code = run(
            ['init', '--root', root, '--name', 'Квитно', '--id', 'com.example.kvitno'],
            (line) => lines.push(line),
        );
        expect(code).toBe(1);
        expect(lines.join('\n')).toMatch(/--slug/);
    });

    it('takes a Cyrillic name with --slug and names the crate after the product', () => {
        const lines: string[] = [];
        const code = run(
            [
                'init',
                '--root',
                root,
                '--name',
                'Квитно',
                '--id',
                'com.example.kvitno',
                '--slug',
                'kvitno',
            ],
            (line) => lines.push(line),
        );
        expect(code).toBe(0);
        expect(JSON.parse(read('package.json')).name).toBe('kvitno');
        expect(JSON.parse(read('src-tauri/tauri.conf.json')).productName).toBe('Квитно');
        expect(read('src-tauri/Cargo.toml')).toMatch(/\[package\]\nname = "kvitno"/);
        expect(read('src-tauri/Cargo.toml')).toContain('description = "Квитно"');
        expect(read('src-tauri/Cargo.toml')).not.toContain('starter app');
        expect(existsSync(join(root, 'src-tauri/gen/apple/kvitno.xcodeproj'))).toBe(true);
    });

    it('refuses a slug that is not lower-case Latin', () => {
        expect(() =>
            init(root, {name: 'Квитно', id: 'com.example.kvitno', slug: 'Квитно'}),
        ).toThrow(/--slug must be/);
        expect(() => init(root, {name: 'App', id: 'com.example.app', slug: '1app'})).toThrow(
            /--slug must be/,
        );
    });
});
