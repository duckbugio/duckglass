import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import {type DoctorCheck, check, pass, read, walk} from './doctorApp.js';

// The checks of an app's screens as shipped: no local UI kit beside the kit, no screen left
// visibly broken behind a TODO(duckglass), and references that are the app's own captures.

/** Folders that hold a local copy of a UI kit; a composition used twice lives by its entity. */
const LOCAL_KITS = ['src/ui', 'src/components', 'src/shared/ui', 'src/common/ui'];

/** An app has no `ui` folder: its screens are made of the kit, by section and entity. */
export function checkLocalKit(root: string): DoctorCheck {
    const found = LOCAL_KITS.filter((folder) => existsSync(join(root, folder)));
    return check(
        'local-kit',
        found.map(
            (folder) =>
                `${folder}/ is a local UI kit: put each piece next to the entity that uses it, or ask for it in duckglass`,
        ),
        'no local UI folder',
    );
}

const KIT_TODO = /TODO\(duckglass\)/;
const IMPORT = /\bfrom\s+['"](\.{1,2}\/[^'"]+)['"]|\bimport\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g;
const SOURCE = ['', '.tsx', '.ts', '/index.tsx', '/index.ts'];

/** The page files a route renders: the relative imports of `src/routes.tsx`. */
function routePages(root: string): string[] {
    const routes = read(join(root, 'src/routes.tsx')) ?? read(join(root, 'src/routes.ts'));
    if (routes === null) return [];
    return [...routes.matchAll(IMPORT)].flatMap((match) => {
        const base = normalize(join('src', match[1] ?? match[2]));
        const file = SOURCE.map((suffix) => `${base}${suffix}`).find(
            (path) => /\.tsx?$/.test(path) && existsSync(join(root, path)),
        );
        return file ? [file] : [];
    });
}

/**
 * A known kit defect is fixed in duckglass, not shipped: a `TODO(duckglass)` in a route's page
 * file fails (the screen it marks is visibly broken on a device); elsewhere it is listed.
 */
export function checkKitTodos(root: string): DoctorCheck {
    const pages = new Set(routePages(root));
    const marked = walk(join(root, 'src'))
        .filter((file) => /\.(?:[cm]?[jt]sx?|s?css)$/.test(file))
        .map((file) => `src/${file}`)
        .filter((file) => KIT_TODO.test(read(join(root, file)) ?? ''));
    const inPages = marked.filter((file) => pages.has(file));
    if (inPages.length)
        return check(
            'kit-todos',
            inPages.map(
                (file) =>
                    `${file} is a route's page with a TODO(duckglass): fix the kit first or leave the screen out`,
            ),
            '',
        );
    return {
        id: 'kit-todos',
        ok: true,
        message: marked.length
            ? `TODO(duckglass) outside route pages: ${marked.join(', ')}`
            : 'no TODO(duckglass)',
    };
}

/** The template's reference captures, by SHA-256, as shipped with this package. */
export function templateReferenceHashes(): Set<string> {
    const manifest = join(
        dirname(fileURLToPath(import.meta.url)),
        '..',
        'template-references.json',
    );
    if (!existsSync(manifest)) return new Set();
    return new Set((JSON.parse(readFileSync(manifest, 'utf8')) as {sha256: string[]}).sha256);
}

export const sha256 = (path: string) =>
    createHash('sha256').update(readFileSync(path)).digest('hex');

/**
 * `design/references` holds the app's own screens: a capture of the template's (Billing) is a
 * claim that a device was checked when it was not. Inside duckglass the template is the source.
 */
export function checkReferences(root: string, monorepo: boolean): DoctorCheck {
    const folder = join(root, 'design/references');
    if (monorepo) return pass('references', "the template's references are the source");
    if (!existsSync(folder)) return pass('references', 'no design/references yet');
    const template = templateReferenceHashes();
    const copied = walk(folder)
        .filter((file) => /\.(?:png|jpe?g|webp)$/i.test(file))
        .filter((file) => template.has(sha256(join(folder, file))))
        .map((file) => `design/references/${file}`);
    return check(
        'references',
        copied.length
            ? [
                  `${copied.length} capture(s) are the template's, not the app's: ${copied.slice(0, 5).join(', ')}${copied.length > 5 ? ', …' : ''}. Delete them and capture the app`,
              ]
            : [],
        'design/references holds the app’s own captures',
    );
}

/**
 * Every row of an entity carries the entity's "…" (`menus.md`). Lists the row components
 * (`*Row.tsx`) and lists whose rows open a record (`rowLink`, `onOpen`) that render a `RecordItem`
 * without a `RowActionsMenu`: a read-only record (a payment, a log) may have none, which a file
 * cannot tell, so the check lists them for the review instead of failing.
 */
export function checkRowMenus(root: string): DoctorCheck {
    const bare = walk(join(root, 'src'))
        .filter((file) => /\.tsx$/.test(file) && !/\.test\.tsx$/.test(file))
        .map((file) => `src/${file}`)
        .filter((file) => {
            const text = read(join(root, file)) ?? '';
            if (!/<RecordItem\b/.test(text) || /<RowActionsMenu\b/.test(text)) return false;
            return /Row\.tsx$/.test(file) || /\b(?:rowLink|onOpen)=/.test(text);
        });
    return {
        id: 'row-menus',
        ok: true,
        message: bare.length
            ? `rows without a RowActionsMenu (an entity's row needs one; a read-only record may not): ${bare.join(', ')}`
            : 'every row has its menu',
    };
}
