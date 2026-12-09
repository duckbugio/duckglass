import {existsSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync} from 'node:fs';
import {basename, dirname, join} from 'node:path';

/**
 * What `glass init` names: the product and its bundle id. `slug` names the package, the crate
 * and the Xcode project; it is derived from `name` when that has Latin letters.
 */
export type InitOptions = {name: string; id: string; slug?: string};

const BUNDLE_ID = /^[A-Za-z][\w-]*(\.[A-Za-z][\w-]*)+$/;
const SLUG = /^[a-z][a-z0-9-]*$/;

/** `My App` → `my-app`: the package, the crate and the Xcode project. */
export const slugOf = (name: string) =>
    name
        .normalize('NFKD')
        .replace(/[^\w\s-]/g, '')
        .trim()
        .toLowerCase()
        .replace(/[\s_]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^[-\d]+|-+$/g, '');

/** The slug `glass init` uses: `--slug` as given (checked), else the one derived from the name. */
export function slugFor(to: InitOptions): string {
    if (to.slug !== undefined) {
        if (!SLUG.test(to.slug))
            throw new Error(
                `--slug must be lower-case Latin letters, digits and dashes, starting with a letter, not "${to.slug}"`,
            );
        return to.slug;
    }
    const slug = slugOf(to.name);
    if (!slug)
        throw new Error(
            `the name "${to.name}" has no Latin letters for the package and crate names: pass --slug (for example --slug my-app)`,
        );
    return slug;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type Edit = {file: string; edit: (text: string) => string};

/** A JSON file with some keys set (the rest kept, in order). */
const jsonWith =
    (patch: (value: Record<string, unknown>) => Record<string, unknown>) =>
    (text: string): string => {
        const value = JSON.parse(text) as Record<string, unknown>;
        return `${JSON.stringify({...value, ...patch(value)}, null, 2)}\n`;
    };

type Names = {name: string; id: string; slug: string; lib: string};

/** The web side: package, Tauri config, `index.html`, the manifest, the duckscreen config. */
const webEdits = (from: Names, to: Names): Edit[] => [
    {file: 'package.json', edit: jsonWith(() => ({name: to.slug}))},
    {
        file: 'src-tauri/tauri.conf.json',
        edit: jsonWith((conf) => {
            const app = conf.app as {windows?: Array<Record<string, unknown>>};
            return {
                productName: to.name,
                mainBinaryName: to.name,
                identifier: to.id,
                app: {...app, windows: app.windows?.map((window) => ({...window, title: to.name}))},
            };
        }),
    },
    {
        file: 'index.html',
        edit: (text) =>
            text
                .replace(/<title>[^<]*<\/title>/, `<title>${to.name}</title>`)
                .replace(new RegExp(`(<noscript>[^<]*)${escape(from.name)}`), `$1${to.name}`),
    },
    {
        file: 'src/manifest.ts',
        edit: (text) =>
            text.replace(
                new RegExp(`(app:\\s*\\{[^}]*name:\\s*)(['"])${escape(from.name)}\\2`),
                `$1$2${to.name}$2`,
            ),
    },
    {file: 'design/screen.config.json', edit: jsonWith(() => ({name: to.name}))},
];

/** The native side: the crate, and the Xcode project named after it. */
const nativeEdits = (from: Names, to: Names): Edit[] => [
    {
        file: 'src-tauri/Cargo.toml',
        edit: (text) =>
            text
                .replace(/^(\[package\][^[]*?^name = )"[^"]*"/ms, `$1"${to.slug}"`)
                .replace(
                    /^(\[package\][^[]*?^description = )"[^"]*"/ms,
                    `$1${JSON.stringify(to.name)}`,
                )
                .replace(/^(\[lib\][^[]*?^name = )"[^"]*"/ms, `$1"${to.lib}"`),
    },
    {
        // The lock names the root package too: left as it was, Cargo re-resolves every
        // dependency, and a patched git source is then fetched instead of patched.
        file: 'src-tauri/Cargo.lock',
        edit: (text) =>
            from.slug
                ? text.replace(
                      new RegExp(`^(\\[\\[package\\]\\]\\nname = )"${from.slug}"$`, 'm'),
                      `$1"${to.slug}"`,
                  )
                : text,
    },
    {
        file: 'src-tauri/src/main.rs',
        edit: (text) => text.replaceAll(`${from.lib}::`, `${to.lib}::`),
    },
    {
        file: 'src-tauri/gen/apple/project.yml',
        edit: (text) =>
            text
                .replace(/^name: .*$/m, `name: ${to.slug}`)
                .replace(/(bundleIdPrefix: ).*$/m, `$1${to.id}`)
                .replace(/(PRODUCT_BUNDLE_IDENTIFIER: ).*$/gm, `$1${to.id}`)
                .replace(/(PRODUCT_NAME: ).*$/gm, `$1${JSON.stringify(to.name)}`)
                .replaceAll(from.slug, to.slug),
    },
    ...[
        `${from.slug}.xcodeproj/project.pbxproj`,
        `${from.slug}.xcodeproj/xcshareddata/xcschemes/${from.slug}_iOS.xcscheme`,
        'Podfile',
    ].map((file) => ({
        file: join('src-tauri/gen/apple', file),
        edit: (text: string) =>
            text
                .replace(/(PRODUCT_BUNDLE_IDENTIFIER = )[^;]*;/g, `$1${to.id};`)
                .replace(/(PRODUCT_NAME = )[^;]*;/g, `$1${JSON.stringify(to.name)};`)
                .replaceAll(from.slug, to.slug),
    })),
];

/** Every place of the template the name and the bundle id live in, as `glass init` rewrites them. */
function edits(root: string, from: Names, to: Names): Edit[] {
    const locales = join(root, 'src/locales');
    return [
        ...webEdits(from, to),
        ...nativeEdits(from, to),
        // A language file that names the app (the template's do not; an app's might).
        ...(existsSync(locales) ? readdirSync(locales) : []).map((file) => ({
            file: join('src/locales', file),
            edit: (text: string) =>
                text.replace(new RegExp(`(['"])${escape(from.name)}\\1`, 'g'), `$1${to.name}$1`),
        })),
    ];
}

const libOf = (slug: string) => `${slug.replace(/-/g, '_')}_lib`;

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
 * `glass init --name <Name> --id <bundle.id> [--slug <slug>]`: makes the template the app's own. Rewrites the
 * product name, the bundle id, the package and crate names and the Xcode project in every
 * place they live; returns the files it changed.
 */
export function init(root: string, to: InitOptions): string[] {
    if (!to.name.trim()) throw new Error('--name is required');
    const slug = slugFor(to);
    if (!BUNDLE_ID.test(to.id))
        throw new Error(`--id must be a reverse-DNS bundle id (com.example.app), not "${to.id}"`);
    const conf = JSON.parse(readFileSync(join(root, 'src-tauri/tauri.conf.json'), 'utf8')) as {
        productName: string;
        identifier: string;
    };
    const cargo = readFileSync(join(root, 'src-tauri/Cargo.toml'), 'utf8');
    const fromSlug = /^\[package\][^[]*?^name = "([^"]+)"/ms.exec(cargo)?.[1] ?? '';
    const from = {
        name: conf.productName,
        id: conf.identifier,
        slug: fromSlug,
        lib: libOf(fromSlug),
    };
    const changed: string[] = [];
    for (const {file, edit} of edits(root, from, {...to, slug, lib: libOf(slug)})) {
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
        changed.push(
            ...renameTree(join(root, 'src-tauri/gen/apple'), from.slug, slug).map((path) =>
                path.slice(root.length + 1),
            ),
        );
    return changed;
}
