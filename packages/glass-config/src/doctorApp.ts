import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';

// The checks of an app's own files: what it imports, how it is built and linted, and that it
// carries no copy of the kit. A kvitno-style app (a vendored bundle, a copied plugin, a second
// UI library, hand-written chrome in index.html) fails here.

export type DoctorCheck = {id: string; ok: boolean; message: string; skipped?: boolean};

export const pass = (id: string, message: string): DoctorCheck => ({id, ok: true, message});
export const fail = (id: string, message: string): DoctorCheck => ({id, ok: false, message});
export const check = (id: string, problems: string[], good: string): DoctorCheck =>
    problems.length ? fail(id, problems.join('; ')) : pass(id, good);

export const read = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : null);
export const readJson = <T>(path: string): T | null => {
    const text = read(path);
    return text === null ? null : (JSON.parse(text) as T);
};
/** The first of `names` that exists in `root`, read. */
const readAny = (root: string, names: string[]) => {
    for (const name of names) {
        const text = read(join(root, name));
        if (text !== null) return {name, text};
    }
    return null;
};

export type PackageJson = {
    name?: string;
    version?: string;
    scripts?: Record<string, string>;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
};

const SKIPPED_DIRS = new Set(['node_modules', 'dist', 'target', '.git']);

/** Every file under `dir` outside dependencies and build output, relative to `dir`. */
export function walk(dir: string, prefix = ''): string[] {
    if (!existsSync(dir)) return [];
    return readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
        if (SKIPPED_DIRS.has(entry.name)) return [];
        const path = prefix ? `${prefix}/${entry.name}` : entry.name;
        return entry.isDirectory() ? [`${path}/`, ...walk(join(dir, entry.name), path)] : [path];
    });
}

const KIT_CLASS = /(?:^|\s)(g-[\w-]+|dg-[\w-]+|db-[\w-]+)/;

/** `index.html` is a bare document: the preset and the shell put on every class and colour. */
export function checkIndexHtml(root: string): DoctorCheck {
    const html = read(join(root, 'index.html'));
    if (html === null) return fail('index-html', 'no index.html');
    const page = html.replace(/<!--[\s\S]*?-->/g, '');
    const problems = [...page.matchAll(/\sclass\s*=\s*["']([^"']*)["']/g)]
        .map((match) => KIT_CLASS.exec(match[1])?.[1])
        .filter(Boolean)
        .map((name) => `the kit's class ${name}`);
    if (/<style\b/i.test(page)) problems.push('a <style> element');
    if (/<link\b[^>]*rel=["']?stylesheet/i.test(page)) problems.push('a stylesheet link');
    if (/\sstyle\s*=/i.test(page)) problems.push('an inline style');
    if ((page.match(/<script\b/gi) ?? []).length > 1) problems.push('more than one script');
    if (!/<meta\b[^>]*viewport-fit=cover/i.test(page))
        problems.push('a viewport without viewport-fit=cover');
    const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(page)?.[1] ?? '';
    if (/<div id=["']root["'][^>]*>\s*(?!<\/div>)\S/i.test(body))
        problems.push('content inside #root');
    const rest = body
        .replace(/<div id=["']root["'][^>]*>[\s\S]*?<\/div>/i, '')
        .replace(/<noscript>[\s\S]*?<\/noscript>/i, '')
        .replace(/<script type=["']module["'][^>]*><\/script>/i, '')
        .trim();
    if (rest) problems.push(`other content in <body>: ${rest.slice(0, 40)}`);
    return check('index-html', problems, 'index.html is #root, a noscript and the module script');
}

const FOREIGN_UI = [
    /^@gravity-ui\//,
    /^lucide-react$/,
    /^@mui\//,
    /^antd$/,
    /^@radix-ui\//,
    /^@headlessui\//,
];

/** No second UI kit or icon set beside duckglass. */
export function checkForeignUi(app: PackageJson): DoctorCheck {
    const found = Object.keys({...app.dependencies, ...app.devDependencies}).filter((name) =>
        FOREIGN_UI.some((pattern) => pattern.test(name)),
    );
    return check(
        'foreign-ui',
        found.map((name) => `${name} (the kit has the component; ask before adding a library)`),
        'no other UI library',
    );
}

const KIT_STYLESHEETS = ['@duckbugio/glass-ui/styles.css', '@duckbugio/glass-shell/styles.css'];

/**
 * The page loads one module that calls `createGlassApp`, the app imports both kit stylesheets
 * (from the entry or a stylesheet of its own), and Tauri ships Vite's `dist`.
 */
export function checkEntry(root: string): DoctorCheck {
    const html = read(join(root, 'index.html')) ?? '';
    const src = /<script type=["']module["'][^>]*src=["']\/?([^"']+)["']/i.exec(html)?.[1];
    const entry = src ? read(join(root, src)) : null;
    const conf = readJson<{build?: {frontendDist?: string}}>(
        join(root, 'src-tauri/tauri.conf.json'),
    );
    const problems: string[] = [];
    if (!entry || !/\bcreateGlassApp\s*\(/.test(entry))
        problems.push(`the module script (${src ?? 'none'}) must call createGlassApp`);
    const sources = walk(join(root, 'src'))
        .filter((file) => /\.(?:[cm]?[jt]sx?|s?css)$/.test(file))
        .map((file) => read(join(root, 'src', file)) ?? '');
    for (const sheet of KIT_STYLESHEETS)
        if (!sources.some((text) => text.includes(sheet)))
            problems.push(
                `nothing in src imports ${sheet}; without it the screens render unstyled`,
            );
    if (conf && conf.build?.frontendDist !== '../dist')
        problems.push('tauri.conf.json build.frontendDist must be "../dist" (Vite\'s output)');
    return check('entry', problems, `${src} starts the app with createGlassApp`);
}

/** Vite runs the `glass()` preset and resolves the kit itself (no aliases into a copy). */
export function checkVite(root: string): DoctorCheck {
    const config = readAny(root, [
        'vite.config.ts',
        'vite.config.mts',
        'vite.config.js',
        'vite.config.mjs',
    ]);
    if (!config) return fail('vite', 'no vite.config');
    const problems: string[] = [];
    if (!/@duckbugio\/glass-config\/vite/.test(config.text) || !/\bglass\s*\(/.test(config.text))
        problems.push(`${config.name} must use glass() from @duckbugio/glass-config/vite`);
    if (/\balias\s*:/.test(config.text))
        problems.push(
            `${config.name} must not alias modules (the preset keeps one copy; glass({srcAlias: true}) gives @/ → src/)`,
        );
    return check('vite', problems, `${config.name} uses the glass() preset`);
}

const ALLOWED_IGNORES = /^(?:dist|src-tauri|scripts)(?:\/|$)/;

/** ESLint and stylelint run the kit's presets over every source and stylesheet. */
export function checkLintConfig(root: string, app: PackageJson): DoctorCheck {
    const eslint = readAny(root, ['eslint.config.js', 'eslint.config.mjs', 'eslint.config.ts']);
    const stylelint = readAny(root, [
        'stylelint.config.mjs',
        'stylelint.config.js',
        'stylelint.config.cjs',
        '.stylelintrc.json',
    ]);
    const problems: string[] = [];
    if (
        !eslint ||
        !/@duckbugio\/glass-config\/eslint/.test(eslint.text) ||
        !/\.\.\.app\b/.test(eslint.text)
    )
        problems.push('eslint.config.js must spread `app` from @duckbugio/glass-config/eslint');
    const ignores = [...(eslint?.text ?? '').matchAll(/ignores\s*:\s*\[([^\]]*)\]/g)].flatMap(
        (match) => [...match[1].matchAll(/["'`]([^"'`]+)["'`]/g)].map((item) => item[1]),
    );
    const extra = ignores.filter((pattern) => !ALLOWED_IGNORES.test(pattern));
    if (extra.length)
        problems.push(`ESLint ignores more than dist, src-tauri, scripts: ${extra.join(', ')}`);
    if (!stylelint || !/@duckbugio\/glass-config\/stylelint/.test(stylelint.text))
        problems.push('stylelint.config.mjs must extend @duckbugio/glass-config/stylelint');
    const lint = app.scripts?.lint ?? '';
    if (!/\bstylelint\b[^&|]*src\/\*\*\/\*\.\{css,scss\}/.test(lint))
        problems.push('the lint script must run stylelint over "src/**/*.{css,scss}"');
    const disabled = walk(join(root, 'src'))
        .filter((file) => /\.(?:[cm]?[jt]sx?|s?css)$/.test(file))
        .filter((file) =>
            /\b(?:eslint|stylelint)-disable/.test(read(join(root, 'src', file)) ?? ''),
        )
        .map((file) => `src/${file}`);
    if (disabled.length) problems.push(`a lint rule is turned off in ${disabled.join(', ')}`);
    return check('lint-config', problems, 'ESLint and stylelint run the kit presets over src');
}

/** No copy of the kit, the plugin or the SDK in the app, and no stylesheet of the kit's classes. */
export function checkCopies(root: string): DoctorCheck {
    const files = walk(root);
    const copies = files.filter((path) => {
        const name = path.replace(/\/$/, '').split('/').at(-1) ?? '';
        return /native-glass|glass-sdk/i.test(name) || /^vendor.*\.js$/i.test(name);
    });
    const styles = files
        .filter((path) => path.startsWith('src/') && /\.s?css$/.test(path))
        .filter((path) => /(?:^|[\s,}])\.(?:dg|g)-[\w-]+/m.test(read(join(root, path)) ?? ''))
        .map((path) => `${path} styles the kit's classes`);
    return check(
        'copies',
        [...copies.map((path) => `${path} looks like a copy of the kit`), ...styles],
        'no copy of the kit, the plugin or its styles',
    );
}

const versionOf = (skill: string | null) =>
    skill ? /^version:\s*["']?([\w.-]+)/m.exec(skill.split(/^---$/m)[1] ?? '')?.[1] : undefined;

/** The repository's own `skills/duckglass/SKILL.md`, found upwards from `root`. */
function repositorySkill(root: string): string | null {
    let dir = resolve(root);
    for (;;) {
        const skill = read(join(dir, 'skills/duckglass/SKILL.md'));
        if (skill !== null) return skill;
        const parent = dirname(dir);
        if (parent === dir) return null;
        dir = parent;
    }
}

/** AGENTS.md sends agents to the duckglass skill, installed at the packages' version. */
export function checkSkill(
    root: string,
    version: string | undefined,
    monorepo: boolean,
): DoctorCheck {
    const agents = read(join(root, 'AGENTS.md'));
    const skill =
        read(join(root, '.claude/skills/duckglass/SKILL.md')) ??
        (monorepo ? repositorySkill(root) : null);
    const problems: string[] = [];
    if (!agents || !/\bduckglass\b/.test(agents))
        problems.push('AGENTS.md must name the duckglass skill');
    if (!skill)
        problems.push(
            `install the skill: npx --yes degit duckbugio/duckglass/skills/duckglass#v${version ?? '<version>'} .claude/skills/duckglass` +
                ' (a checkout where .claude/skills is not committed, such as CI, runs this before glass doctor)',
        );
    else if (version && versionOf(skill) !== version)
        problems.push(
            `the skill is ${versionOf(skill) ?? 'unversioned'}, the packages ${version}: install the skill of v${version}`,
        );
    return check(
        'skill',
        problems,
        `AGENTS.md and the duckglass skill ${versionOf(skill) ?? ''}`.trim(),
    );
}
