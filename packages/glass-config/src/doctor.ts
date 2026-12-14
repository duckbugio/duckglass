import {checkKitTodos, checkLocalKit, checkReferences, checkRowMenus} from './doctorScreens.js';
import {existsSync, readdirSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {
    ACCENT_COLOR_SET,
    CANVAS_COLOR_SET,
    appleAssets,
    colorSet,
    nativeColors,
    readTheme,
} from './native.js';
import {
    type DoctorCheck,
    type PackageJson,
    checkCopies,
    checkEntry,
    checkForeignUi,
    checkIndexHtml,
    checkLintConfig,
    checkSkill,
    checkVite,
    fail,
    pass,
    read,
    readJson,
} from './doctorApp.js';

const skip = (id: string, message: string): DoctorCheck => ({id, ok: true, skipped: true, message});

export type {DoctorCheck} from './doctorApp.js';

/** The folder `name` is installed in, looked up from `root` the way Node resolves it. */
function installedDir(root: string, name: string): string | null {
    let dir = resolve(root);
    for (;;) {
        const found = join(dir, 'node_modules', name);
        if (existsSync(join(found, 'package.json'))) return found;
        const parent = dirname(dir);
        if (parent === dir) return null;
        dir = parent;
    }
}

/** The installed `package.json` of `name`, looked up from `root` the way Node resolves it. */
function installed(root: string, name: string): PackageJson | null {
    const dir = installedDir(root, name);
    return dir ? readJson<PackageJson>(join(dir, 'package.json')) : null;
}

const THEME_SELECTOR = /^(:root|\.dg-root(_theme_(light|dark))?|\[data-theme=(light|dark)\])$/;
const BRAND_RAMP = /^(accent|success|danger|warning|info)(-[\w-]+)?$/;
const COLOUR_VALUE = /^(#|rgba?\(|hsla?\(|oklch\(|color-mix\(|light-dark\(|transparent$)/i;

/**
 * The tokens an app may give a value for: colour tokens the kit declares at theme level (the root
 * and local `data-theme` surfaces). A token a component redeclares on its own element, or one that
 * is a size, would take the app's value nowhere or break layout.
 */
export function themeColourTokens(css: string): Set<string> {
    const values = new Map<string, string>();
    for (const [, selectors = '', body = ''] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (!selectors.split(',').every((selector) => THEME_SELECTOR.test(selector.trim())))
            continue;
        for (const [, name = '', value = ''] of body.matchAll(/--dg-([\w-]+)\s*:\s*([^;]+)/g))
            if (!values.has(name)) values.set(name, value.trim());
    }
    const colour = (name: string, seen = new Set<string>()): boolean => {
        const value = values.get(name);
        if (!value || seen.has(name)) return false;
        if (COLOUR_VALUE.test(value)) return true;
        const reference = /^var\(--dg-([\w-]+)\)$/.exec(value)?.[1];
        if (!reference) return false;
        // The brand and status ramps are colours whatever rule declares them.
        return BRAND_RAMP.test(reference) || colour(reference, seen.add(name));
    };
    return new Set([...values.keys()].filter((name) => colour(name)));
}

/** Every token the theme sets is a colour the installed kit declares at theme level. */
function checkThemeTokens(root: string, theme: ReturnType<typeof readTheme>): DoctorCheck {
    const names = [...Object.keys(theme?.tokens ?? {}), ...Object.keys(theme?.tokensDark ?? {})];
    if (!names.length) return pass('theme-tokens', 'the theme sets no kit tokens');
    const dir = installedDir(root, '@duckbugio/glass-ui');
    const css = dir ? read(join(dir, 'dist/styles.css')) : null;
    if (!css) return skip('theme-tokens', '@duckbugio/glass-ui is not installed');
    const known = themeColourTokens(css);
    const unknown = [...new Set(names)].filter((name) => !known.has(name));
    return unknown.length
        ? fail(
              'theme-tokens',
              `the theme sets tokens that are not kit colour tokens of the theme: ${unknown.map((name) => `--dg-${name}`).join(', ')}`,
          )
        : pass('theme-tokens', 'every theme token is a kit colour token');
}

/** `[[package]]` entries of a Cargo.lock: name, version and source. */
export function lockPackages(
    lock: string,
): Array<{name: string; version: string; source?: string}> {
    return lock
        .split(/^\[\[package\]\]$/m)
        .slice(1)
        .map((block) => ({
            name: /^name = "([^"]+)"/m.exec(block)?.[1] ?? '',
            version: /^version = "([^"]+)"/m.exec(block)?.[1] ?? '',
            source: /^source = "([^"]+)"/m.exec(block)?.[1],
        }));
}

const DEPENDENCIES = ['glass-shell', 'glass-ui', 'glass-icons', 'glass-intl'].map(
    (name) => `@duckbugio/${name}`,
);

/** The npm packages of the stack, from the registry's names, at one version with the crate. */
function checkVersions(root: string, app: PackageJson, lock: string | null): DoctorCheck {
    const problems = DEPENDENCIES.filter((name) => !app.dependencies?.[name]).map(
        (name) => `${name} must be a dependency`,
    );
    if (!app.devDependencies?.['@duckbugio/glass-config'])
        problems.push('@duckbugio/glass-config must be a devDependency');
    if (
        app.dependencies?.['@duckbugio/glass-native'] ||
        app.devDependencies?.['@duckbugio/glass-native']
    )
        problems.push('@duckbugio/glass-native comes with @duckbugio/glass-ui: do not list it');
    if (problems.length) return fail('versions', problems.join('; '));
    const names = Object.keys({...app.dependencies, ...app.devDependencies}).filter((name) =>
        name.startsWith('@duckbugio/glass-'),
    );
    const versions = new Map<string, string>();
    for (const name of [...names, '@duckbugio/glass-native']) {
        const found = installed(root, name);
        if (found?.version) versions.set(name, found.version);
        else if (names.includes(name)) return fail('versions', `${name} is not installed`);
    }
    const crate =
        lock && lockPackages(lock).find((item) => item.name === 'tauri-plugin-native-glass');
    if (crate) versions.set('tauri-plugin-native-glass (crate)', crate.version);
    const distinct = new Set(versions.values());
    const list = [...versions].map(([name, version]) => `${name} ${version}`).join(', ');
    return distinct.size <= 1
        ? pass('versions', `one version: ${[...distinct][0]}`)
        : fail('versions', `the packages and the crate must share one version: ${list}`);
}

/** The plugin is registered and the window has its capability. */
function checkPlugin(root: string): DoctorCheck[] {
    const tauri = join(root, 'src-tauri');
    const sources = ['src/lib.rs', 'src/main.rs']
        .map((file) => read(join(tauri, file)) ?? '')
        .join('\n');
    const registered = /tauri_plugin_native_glass::init\(\)/.test(sources)
        ? pass('plugin', 'tauri_plugin_native_glass::init() is registered')
        : fail('plugin', 'register the plugin: .plugin(tauri_plugin_native_glass::init())');
    const dir = join(tauri, 'capabilities');
    type Capability = {permissions?: unknown[]; platforms?: string[]; windows?: string[]};
    const capabilities = existsSync(dir)
        ? readdirSync(dir)
              .filter((file) => file.endsWith('.json'))
              .map((file) => readJson<Capability>(join(dir, file)) ?? {})
        : [];
    const ids = (cap: Capability) =>
        (cap.permissions ?? []).map((permission) =>
            typeof permission === 'string'
                ? permission
                : (permission as {identifier?: string}).identifier,
        );
    const permissions = (platform?: string) =>
        capabilities
            .filter((cap) => !platform || !cap.platforms || cap.platforms.includes(platform))
            .flatMap(ids);
    // The plugin's permission must reach the main window on every platform it runs on.
    const label =
        readJson<{app?: {windows?: Array<{label?: string}>}}>(join(tauri, 'tauri.conf.json'))?.app
            ?.windows?.[0]?.label ?? 'main';
    const glass = capabilities.filter(
        (cap) =>
            ids(cap).includes('native-glass:default') &&
            (!cap.windows || cap.windows.includes(label) || cap.windows.includes('*')),
    );
    const everywhere =
        glass.some((cap) => !cap.platforms) ||
        ['macOS', 'iOS'].every((platform) =>
            glass.some((cap) => cap.platforms?.includes(platform)),
        );
    const mac = permissions('macOS');
    const missingMac = [
        'core:window:allow-set-theme',
        'core:window:allow-set-background-color',
    ].filter((permission) => !mac.includes(permission));
    return [
        registered,
        everywhere
            ? pass('capability', `native-glass:default is granted to "${label}" on every platform`)
            : fail(
                  'capability',
                  `grant "native-glass:default" to the "${label}" window in a capability with no platforms`,
              ),
        missingMac.length
            ? fail('macos-capability', `the macOS window needs ${missingMac.join(', ')}`)
            : pass('macos-capability', 'the macOS window may set its theme and background'),
    ];
}

const DUCKGLASS_GIT = /^git\+https:\/\/github\.com\/duckbugio\/duckglass(?:[?#]|$)/;

/**
 * Cargo takes the plugin and the patched wry from duckglass's repository. A path (a copy in the
 * app, or this repository's crates) passes only with `--monorepo`.
 */
function checkCrates(lock: string | null, localPaths: boolean): DoctorCheck {
    if (lock === null) return skip('crates', 'no src-tauri/Cargo.lock yet (build once)');
    const problems: string[] = [];
    const found: string[] = [];
    for (const name of ['wry', 'tauri-plugin-native-glass']) {
        const entries = lockPackages(lock).filter((item) => item.name === name);
        if (entries.length !== 1) {
            problems.push(`Cargo.lock has ${entries.length} ${name} packages, expected one`);
            continue;
        }
        const [{source, version}] = entries;
        if (source && DUCKGLASS_GIT.test(source)) found.push(`${name} ${version} from duckglass`);
        else if (!source && localPaths) found.push(`${name} ${version} from a duckglass checkout`);
        else if (source)
            problems.push(
                `${name} ${version} resolves to ${source}: take it from duckglass${name === 'wry' ? ' ([patch.crates-io]; without the patch a live presentation aborts the app)' : ''}`,
            );
        else
            problems.push(
                `${name} ${version} is a path: take it from git https://github.com/duckbugio/duckglass at the release tag (a copy in the app drifts from the kit)`,
            );
    }
    return problems.length ? fail('crates', problems.join('; ')) : pass('crates', found.join(', '));
}

/** The macOS window: an overlay titlebar the shell draws its one drag region into. */
function checkWindow(root: string): DoctorCheck {
    const conf = readJson<{app?: {windows?: Array<Record<string, unknown>>}}>(
        join(root, 'src-tauri/tauri.conf.json'),
    );
    const window = conf?.app?.windows?.[0];
    if (!window) return fail('window', 'src-tauri/tauri.conf.json has no window');
    const wrong = Object.entries({
        titleBarStyle: 'Overlay',
        hiddenTitle: true,
        acceptFirstMouse: true,
    })
        .filter(([key, value]) => window[key] !== value)
        .map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
    if (window.decorations === false) wrong.push('decorations: true');
    return wrong.length
        ? fail('window', `the main window needs ${wrong.join(', ')}`)
        : pass('window', 'overlay titlebar, hidden title, first-mouse clicks');
}

/** No window or web view is transparent: the canvas behind the app is the shell's colour. */
function checkTransparency(root: string): DoctorCheck {
    const transparent = ['tauri.conf.json', 'tauri.ios.conf.json', 'tauri.macos.conf.json']
        .map((file) => ({
            file,
            conf: readJson<{app?: {windows?: Array<{transparent?: boolean}>}}>(
                join(root, 'src-tauri', file),
            ),
        }))
        .filter(({conf}) => conf?.app?.windows?.some((window) => window.transparent))
        .map(({file}) => file);
    return transparent.length
        ? fail(
              'ios-window',
              `a transparent window in ${transparent.join(', ')}: the system shows through on launch and under sheets`,
          )
        : pass('ios-window', 'no transparent window');
}

const check = (id: string, ok: boolean, good: string, bad: string): DoctorCheck =>
    ok ? pass(id, good) : fail(id, bad);

/** The colour sets `glass native` writes, equal to the theme's when there is a theme file. */
function checkColorSets(root: string, theme: ReturnType<typeof readTheme>): DoctorCheck[] {
    const colors = theme ? nativeColors(theme) : null;
    return [
        ['accent-color', ACCENT_COLOR_SET, colors?.accent],
        ['launch-background', CANVAS_COLOR_SET, colors?.canvas],
    ].map(([id, name, pair]) => {
        const set = name as string;
        const contents = read(join(appleAssets(root), set, 'Contents.json'));
        if (contents === null) return fail(id as string, `${set} is missing: run npx glass native`);
        const expected = pair as {light: string; dark: string} | undefined;
        return check(
            id as string,
            !expected || contents === colorSet(expected.light, expected.dark),
            `${set} ${expected ? 'matches the theme' : 'is present'}`,
            `${set} does not match the theme: run npx glass native`,
        );
    });
}

/** The iOS project: resizable scenes for the foldable and split view, the accent and canvas. */
function checkIos(root: string, theme: ReturnType<typeof readTheme>): DoctorCheck[] {
    const apple = join(root, 'src-tauri/gen/apple');
    const project = read(join(apple, 'project.yml'));
    if (project === null) return [skip('ios', 'no iOS project (npx tauri ios init)')];
    const plists = readdirSync(apple, {withFileTypes: true})
        .filter((entry) => entry.isDirectory())
        .map((entry) => read(join(apple, entry.name, 'Info.plist')) ?? '');
    const fullScreen =
        /UIRequiresFullScreen:\s*true/.test(project) ||
        plists.some((plist) => /<key>UIRequiresFullScreen<\/key>\s*<true\/>/.test(plist));
    const orientations =
        /UISupportedInterfaceOrientations~ipad:\s*\n((?:\s+- .*\n?)+)/.exec(project)?.[1] ?? '';
    const missing = ['Portrait', 'PortraitUpsideDown', 'LandscapeLeft', 'LandscapeRight'].filter(
        (name) => !new RegExp(`UIInterfaceOrientation${name}\\b`).test(orientations),
    );
    return [
        check(
            'ios-scenes',
            !fullScreen,
            'no UIRequiresFullScreen',
            'UIRequiresFullScreen is set: the app cannot resize (iPhone Duo, split view)',
        ),
        check(
            'ios-orientations',
            !missing.length,
            'iPad allows every orientation',
            `iPad must allow every orientation to resize; missing ${missing.join(', ')}`,
        ),
        check(
            'ios-scene-manifest',
            /UIApplicationSceneManifest:/.test(project),
            'the app uses the scene lifecycle',
            'add UIApplicationSceneManifest (iPadOS 27 requires the scene lifecycle)',
        ),
        // The build reads the generated Info.plist, not project.yml: a plist older than the spec
        // runs the legacy lifecycle, where the iPhone Duo's open screen gets no vertical bar.
        check(
            'ios-info-plist',
            plists.every((plist) => !plist || /<key>UIApplicationSceneManifest<\/key>/.test(plist)),
            'Info.plist carries the scene manifest',
            'Info.plist is older than project.yml (no UIApplicationSceneManifest): run xcodegen generate in src-tauri/gen/apple',
        ),
        ...checkColorSets(root, theme),
        check(
            'launch-screen',
            /LaunchBackground/.test(read(join(apple, 'LaunchScreen.storyboard')) ?? ''),
            'the launch screen paints LaunchBackground',
            'LaunchScreen.storyboard must use the LaunchBackground colour',
        ),
    ];
}

/**
 * Every check of `glass doctor` for the app at `root`; `monorepo`: inside duckglass itself;
 * `localCrates`: an app before the release tag, whose crates are paths into a checkout (only the
 * crates check is relaxed).
 */
export function doctor(
    root: string,
    {
        theme: themeFile,
        monorepo = false,
        localCrates = false,
    }: {theme?: string; monorepo?: boolean; localCrates?: boolean} = {},
): DoctorCheck[] {
    const app = readJson<PackageJson>(join(root, 'package.json'));
    if (!app) return [fail('versions', 'no package.json')];
    const lock = read(join(root, 'src-tauri/Cargo.lock'));
    const theme = readTheme(root, themeFile);
    return [
        checkVersions(root, app, lock),
        ...checkPlugin(root),
        checkCrates(lock, monorepo || localCrates),
        checkWindow(root),
        checkTransparency(root),
        ...checkIos(root, theme),
        checkThemeTokens(root, theme),
        checkIndexHtml(root),
        checkForeignUi(app),
        checkEntry(root),
        checkVite(root),
        checkLintConfig(root, app),
        checkCopies(root),
        checkLocalKit(root),
        checkKitTodos(root),
        checkReferences(root, monorepo),
        checkRowMenus(root),
        checkSkill(root, installed(root, '@duckbugio/glass-shell')?.version, monorepo),
    ];
}
