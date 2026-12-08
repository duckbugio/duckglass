import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {
    ACCENT_COLOR_SET,
    CANVAS_COLOR_SET,
    appleAssets,
    colorSet,
    nativeColors,
    readTheme,
} from './native.js';

/** One finding of `glass doctor`. */
export type DoctorCheck = {id: string; ok: boolean; message: string; skipped?: boolean};

const pass = (id: string, message: string): DoctorCheck => ({id, ok: true, message});
const fail = (id: string, message: string): DoctorCheck => ({id, ok: false, message});
const skip = (id: string, message: string): DoctorCheck => ({id, ok: true, skipped: true, message});

const read = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : null);
const readJson = <T>(path: string): T | null => {
    const text = read(path);
    return text === null ? null : (JSON.parse(text) as T);
};

type PackageJson = {
    name?: string;
    version?: string;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
};

/** The installed `package.json` of `name`, looked up from `root` the way Node resolves it. */
function installed(root: string, name: string): PackageJson | null {
    let dir = resolve(root);
    for (;;) {
        const found = readJson<PackageJson>(join(dir, 'node_modules', name, 'package.json'));
        if (found) return found;
        const parent = dirname(dir);
        if (parent === dir) return null;
        dir = parent;
    }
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

/** The npm packages of the stack: one version for all, and the crate's. */
function checkVersions(root: string, lock: string | null): DoctorCheck {
    const app = readJson<PackageJson>(join(root, 'package.json'));
    if (!app) return fail('versions', 'no package.json');
    const names = Object.keys({...app.dependencies, ...app.devDependencies}).filter((name) =>
        name.startsWith('@duckbug/glass-'),
    );
    const versions = new Map<string, string>();
    for (const name of [...names, '@duckbug/glass-native']) {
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
        ? pass('versions', `one version: ${[...distinct][0] ?? 'none'}`)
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
    const capabilities = existsSync(dir)
        ? readdirSync(dir)
              .filter((file) => file.endsWith('.json'))
              .map((file) =>
                  readJson<{permissions?: unknown[]; platforms?: string[]}>(join(dir, file)),
              )
        : [];
    const permissions = (platform?: string) =>
        capabilities
            .filter((cap) => !platform || !cap?.platforms || cap.platforms.includes(platform))
            .flatMap((cap) => cap?.permissions ?? [])
            .map((permission) =>
                typeof permission === 'string'
                    ? permission
                    : (permission as {identifier?: string}).identifier,
            );
    const all = permissions();
    const mac = permissions('macOS');
    const missingMac = [
        'core:window:allow-set-theme',
        'core:window:allow-set-background-color',
    ].filter((permission) => !mac.includes(permission));
    return [
        registered,
        all.includes('native-glass:default')
            ? pass('capability', 'native-glass:default is granted')
            : fail('capability', 'add "native-glass:default" to a capability of the main window'),
        missingMac.length
            ? fail('macos-capability', `the macOS window needs ${missingMac.join(', ')}`)
            : pass('macos-capability', 'the macOS window may set its theme and background'),
    ];
}

/** Cargo resolves wry to the patched crate: a path (in this repository) or duckglass's git. */
function checkWry(lock: string | null): DoctorCheck {
    if (lock === null) return skip('wry', 'no src-tauri/Cargo.lock yet (build once)');
    const wry = lockPackages(lock).filter((item) => item.name === 'wry');
    if (wry.length !== 1)
        return fail('wry', `Cargo.lock has ${wry.length} wry packages, expected one`);
    const [{source, version}] = wry;
    if (!source) return pass('wry', `wry ${version} resolves to a path (the patched crate)`);
    if (/^git\+https:\/\/github\.com\/duckbugio\/duckglass/.test(source))
        return pass('wry', `wry ${version} resolves to duckglass's patched crate`);
    return fail(
        'wry',
        `wry ${version} resolves to ${source}: add [patch.crates-io] wry from duckglass (without the patch a live presentation aborts the app)`,
    );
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
        ...checkColorSets(root, theme),
        check(
            'launch-screen',
            /LaunchBackground/.test(read(join(apple, 'LaunchScreen.storyboard')) ?? ''),
            'the launch screen paints LaunchBackground',
            'LaunchScreen.storyboard must use the LaunchBackground colour',
        ),
    ];
}

const KIT_CLASS = /(?:^|\s)(g-[\w-]+|dg-[\w-]+|db-[\w-]+)/;

/** `index.html` names no kit or Gravity class: the preset and the shell put them on. */
function checkIndexHtml(root: string): DoctorCheck {
    const html = read(join(root, 'index.html'));
    if (html === null) return fail('index-html', 'no index.html');
    const classes = [...html.matchAll(/\sclass\s*=\s*["']([^"']*)["']/g)]
        .map((match) => KIT_CLASS.exec(match[1])?.[1])
        .filter(Boolean);
    return classes.length
        ? fail('index-html', `index.html uses kit or Gravity classes: ${classes.join(', ')}`)
        : pass('index-html', 'index.html uses no kit or Gravity class');
}

/** Every check of `glass doctor` for the app at `root`. */
export function doctor(
    root: string,
    {theme: themeFile}: {theme?: string; monorepo?: boolean} = {},
): DoctorCheck[] {
    const lock = read(join(root, 'src-tauri/Cargo.lock'));
    const theme = readTheme(root, themeFile);
    return [
        checkVersions(root, lock),
        ...checkPlugin(root),
        checkWry(lock),
        checkWindow(root),
        ...checkIos(root, theme),
        checkIndexHtml(root),
    ];
}
