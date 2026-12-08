import {existsSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync} from 'node:fs';
import {basename, dirname, join} from 'node:path';

/** What `glass init` names: the product and its bundle id. */
export type InitOptions = {name: string; id: string};

const BUNDLE_ID = /^[A-Za-z][\w-]*(\.[A-Za-z][\w-]*)+$/;

/** `My App` → `my-app`: the package, the crate and the Xcode project. */
export const slugOf = (name: string) =>
    name
        .normalize('NFKD')
        .replace(/[^\w\s-]/g, '')
        .trim()
        .toLowerCase()
        .replace(/[\s_]+/g, '-')
        .replace(/-+/g, '-');

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type Edit = {file: string; edit: (text: string) => string};

/** Every place of the template the name and the bundle id live in, as `glass init` rewrites them. */
function edits(root: string, from: {name: string; id: string; slug: string}, to: InitOptions) {
    const slug = slugOf(to.name);
    const lib = `${slug.replace(/-/g, '_')}_lib`;
    const fromLib = `${from.slug.replace(/-/g, '_')}_lib`;
    const json =
        (change: (value: Record<string, unknown>) => void) =>
        (text: string): string => {
            const value = JSON.parse(text) as Record<string, unknown>;
            change(value);
            return `${JSON.stringify(value, null, 2)}\n`;
        };
    const quoted = (text: string, value: string, next: string) =>
        text.replace(new RegExp(`(['"])${escape(value)}\\1`, 'g'), `$1${next}$1`);
    const list: Edit[] = [
        {
            file: 'package.json',
            edit: json((pkg) => {
                pkg.name = slug;
            }),
        },
        {
            file: 'src-tauri/tauri.conf.json',
            edit: json((conf) => {
                conf.productName = to.name;
                conf.mainBinaryName = to.name;
                conf.identifier = to.id;
                const windows = (conf.app as {windows?: Array<Record<string, unknown>>}).windows;
                for (const window of windows ?? []) window.title = to.name;
            }),
        },
        {
            file: 'index.html',
            edit: (text) =>
                text
                    .replace(/<title>[^<]*<\/title>/, `<title>${to.name}</title>`)
                    .replace(
                        new RegExp(`(<noscript>[^<]*)${escape(from.name)}`),
                        `$1${to.name}`,
                    ),
        },
        {
            file: 'src/manifest.ts',
            edit: (text) =>
                text.replace(
                    new RegExp(`(app:\\s*\\{[^}]*name:\\s*)(['"])${escape(from.name)}\\2`),
                    `$1$2${to.name}$2`,
                ),
        },
        {
            file: 'design/screen.config.json',
            edit: json((config) => {
                config.name = to.name;
            }),
        },
        {
            file: 'src-tauri/Cargo.toml',
            edit: (text) =>
                text
                    .replace(/^(\[package\][^[]*?^name = )"[^"]*"/ms, `$1"${slug}"`)
                    .replace(/^(\[lib\][^[]*?^name = )"[^"]*"/ms, `$1"${lib}"`),
        },
        {file: 'src-tauri/src/main.rs', edit: (text) => text.replaceAll(`${fromLib}::`, `${lib}::`)},
        {
            file: 'src-tauri/gen/apple/project.yml',
            edit: (text) =>
                text
                    .replace(/^name: .*$/m, `name: ${slug}`)
                    .replace(/(bundleIdPrefix: ).*$/m, `$1${to.id}`)
                    .replace(/(PRODUCT_BUNDLE_IDENTIFIER: ).*$/gm, `$1${to.id}`)
                    .replace(/(PRODUCT_NAME: ).*$/gm, `$1${JSON.stringify(to.name)}`)
                    .replaceAll(from.slug, slug),
        },
    ];
    // The Xcode project: its folder, target and scheme are named after the crate.
    const apple = join(root, 'src-tauri/gen/apple');
    for (const file of [
        `${from.slug}.xcodeproj/project.pbxproj`,
        `${from.slug}.xcodeproj/xcshareddata/xcschemes/${from.slug}_iOS.xcscheme`,
        'Podfile',
    ])
        list.push({
            file: join('src-tauri/gen/apple', file),
            edit: (text) =>
                text
                    .replace(/(PRODUCT_BUNDLE_IDENTIFIER = )[^;]*;/g, `$1${to.id};`)
                    .replace(/(PRODUCT_NAME = )[^;]*;/g, `$1${JSON.stringify(to.name)};`)
                    .replaceAll(from.slug, slug),
        });
    for (const file of existsSync(join(root, 'src/locales'))
        ? readdirSync(join(root, 'src/locales'))
        : [])
        list.push({
            file: join('src/locales', file),
            edit: (text) => quoted(text, from.name, to.name),
        });
    return {list, apple, slug};
}

/** Renames every file and folder under `dir` whose name contains `from` (deepest first). */
function renameTree(dir: string, from: string, to: string): string[] {
    if (!existsSync(dir)) return [];
    const renamed: string[] = [];
    for (const entry of readdirSync(dir)) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) renamed.push(...renameTree(path, from, to));
        if (entry.includes(from)) {
            const next = join(dirname(path), basename(path).replaceAll(from, to));
            renameSync(path, next);
            renamed.push(next);
        }
    }
    return renamed;
}

/**
 * `glass init --name <Name> --id <bundle.id>`: makes the template the app's own. Rewrites the
 * product name, the bundle id, the package and crate names and the Xcode project in every
 * place they live; returns the files it changed.
 */
export function init(root: string, to: InitOptions): string[] {
    if (!to.name.trim() || !slugOf(to.name)) throw new Error('--name is required');
    if (!BUNDLE_ID.test(to.id))
        throw new Error(`--id must be a reverse-DNS bundle id (com.example.app), not "${to.id}"`);
    const conf = JSON.parse(readFileSync(join(root, 'src-tauri/tauri.conf.json'), 'utf8')) as {
        productName: string;
        identifier: string;
    };
    const cargo = readFileSync(join(root, 'src-tauri/Cargo.toml'), 'utf8');
    const from = {
        name: conf.productName,
        id: conf.identifier,
        slug: /^\[package\][^[]*?^name = "([^"]+)"/ms.exec(cargo)?.[1] ?? '',
    };
    const {list, apple, slug} = edits(root, from, to);
    const changed: string[] = [];
    for (const {file, edit} of list) {
        const path = join(root, file);
        if (!existsSync(path)) continue;
        const text = readFileSync(path, 'utf8');
        const next = edit(text);
        if (next !== text) {
            writeFileSync(path, next);
            changed.push(file);
        }
    }
    if (from.slug && from.slug !== slug)
        changed.push(...renameTree(apple, from.slug, slug).map((path) => path.slice(root.length + 1)));
    return changed;
}
