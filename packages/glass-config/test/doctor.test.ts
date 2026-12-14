import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {run} from '../src/cli.js';
import {doctor, lockPackages} from '../src/doctor.js';
import {colorSet, nativeColors, syncNative} from '../src/native.js';

let root: string;
const write = (file: string, content: string) => {
    mkdirSync(dirname(join(root, file)), {recursive: true});
    writeFileSync(join(root, file), content);
};
const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
const theme = {accent: '#1f8a70', accentDark: '#3cc79b'};

const GIT = 'git+https://github.com/duckbugio/duckglass?tag=v0.1.0#abc';
const sourceLine = (source: string | null) => (source ? `source = "${source}"\n` : '');
const lock = (
    wrySource: string | null = GIT,
    plugin = '0.1.0',
    pluginSource: string | null = GIT,
) => `version = 4

[[package]]
name = "tauri-plugin-native-glass"
version = "${plugin}"
${sourceLine(pluginSource)}
[[package]]
name = "wry"
version = "0.57.0"
${sourceLine(wrySource)}checksum = "abc"
`;

const PROJECT = `targets:
  app_iOS:
    info:
      properties:
        UIApplicationSceneManifest:
          UIApplicationSupportsMultipleScenes: false
        UISupportedInterfaceOrientations~ipad:
          - UIInterfaceOrientationPortrait
          - UIInterfaceOrientationPortraitUpsideDown
          - UIInterfaceOrientationLandscapeLeft
          - UIInterfaceOrientationLandscapeRight
`;

const PLIST = '<plist><dict><key>UIApplicationSceneManifest</key><dict></dict></dict></plist>';

const PACKAGES = [
    'glass-ui',
    'glass-shell',
    'glass-icons',
    'glass-intl',
    'glass-config',
    'glass-native',
];
const INDEX = `<!doctype html>
<html lang="en">
    <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    </head>
    <body>
        <!-- the static splash -->
        <div id="root"></div>
        <noscript>Needs JavaScript.</noscript>
        <script type="module" src="/src/main.tsx"></script>
    </body>
</html>
`;

/** A healthy app, as the template is. */
function healthyApp() {
    write(
        'package.json',
        json({
            scripts: {lint: 'tsc && eslint . && stylelint "src/**/*.{css,scss}" index.html'},
            dependencies: Object.fromEntries(
                ['glass-ui', 'glass-shell', 'glass-icons', 'glass-intl'].map((name) => [
                    `@duckbugio/${name}`,
                    '0.1.0',
                ]),
            ),
            devDependencies: {'@duckbugio/glass-config': '0.1.0'},
        }),
    );
    for (const name of PACKAGES)
        write(`node_modules/@duckbugio/${name}/package.json`, json({name, version: '0.1.0'}));
    write('src/theme.json', json(theme));
    write(
        'src/main.tsx',
        [
            "import '@duckbugio/glass-ui/styles.css';",
            "import '@duckbugio/glass-shell/styles.css';",
            "createGlassApp({manifest, routes}).mount('#root');",
        ].join('\n'),
    );
    write('index.html', INDEX);
    write(
        'vite.config.ts',
        "import {glass} from '@duckbugio/glass-config/vite';\nexport default {plugins: [glass()]};",
    );
    write(
        'eslint.config.js',
        "import {app} from '@duckbugio/glass-config/eslint';\nexport default [{ignores: ['dist/**', 'src-tauri/**', 'scripts/**']}, ...app];",
    );
    write(
        'stylelint.config.mjs',
        "export default {extends: ['@duckbugio/glass-config/stylelint']};",
    );
    write('AGENTS.md', 'Build screens with the duckglass skill.');
    write('.claude/skills/duckglass/SKILL.md', '---\nname: duckglass\nversion: 0.1.0\n---\n');
    write('src-tauri/src/lib.rs', '.plugin(tauri_plugin_native_glass::init())');
    write('src-tauri/Cargo.lock', lock());
    write(
        'src-tauri/capabilities/default.json',
        json({windows: ['main'], permissions: ['core:default', 'native-glass:default']}),
    );
    write(
        'src-tauri/capabilities/macos-window.json',
        json({
            platforms: ['macOS'],
            permissions: ['core:window:allow-set-theme', 'core:window:allow-set-background-color'],
        }),
    );
    write(
        'src-tauri/tauri.conf.json',
        json({
            build: {frontendDist: '../dist'},
            app: {
                windows: [
                    {
                        label: 'main',
                        titleBarStyle: 'Overlay',
                        hiddenTitle: true,
                        acceptFirstMouse: true,
                    },
                ],
            },
        }),
    );
    write('src-tauri/gen/apple/project.yml', PROJECT);
    write('src-tauri/gen/apple/app_iOS/Info.plist', PLIST);
    write('src-tauri/gen/apple/LaunchScreen.storyboard', '<color name="LaunchBackground"/>');
    syncNative(root, theme);
}

const failing = (options: {monorepo?: boolean} = {}) =>
    doctor(root, options)
        .filter((check) => !check.ok)
        .map((check) => check.id);

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'glass-doctor-'));
    healthyApp();
});
afterEach(() => rmSync(root, {recursive: true, force: true}));

describe('glass doctor', () => {
    it('passes a healthy app', () => {
        expect(failing()).toEqual([]);
        const lines: string[] = [];
        expect(run(['doctor', '--root', root], (line) => lines.push(line))).toBe(0);
        expect(lines.at(-1)).toContain('All checks passed');
    });

    it('takes wry and the plugin from duckglass, a path only inside the repository', () => {
        write(
            'src-tauri/Cargo.lock',
            lock('registry+https://github.com/rust-lang/crates.io-index'),
        );
        expect(failing()).toEqual(['crates']);
        // A plugin copied into the app (kvitno's ios/native-glass) is a path.
        write('src-tauri/Cargo.lock', lock(GIT, '0.1.0', null));
        expect(failing()).toEqual(['crates']);
        write('src-tauri/Cargo.lock', lock(null, '0.1.0', null));
        expect(failing()).toEqual(['crates']);
        expect(failing({monorepo: true})).toEqual([]);
    });

    it('requires the four packages, glass-config as a dev tool and no direct glass-native', () => {
        const app = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
        write('package.json', json({...app, dependencies: {}}));
        expect(failing()).toEqual(['versions']);
        write(
            'package.json',
            json({...app, dependencies: {...app.dependencies, '@duckbugio/glass-native': '0.1.0'}}),
        );
        expect(failing()).toEqual(['versions']);
    });

    it('fails on another UI library', () => {
        const app = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
        write(
            'package.json',
            json({...app, dependencies: {...app.dependencies, '@gravity-ui/uikit': '7.0.0'}}),
        );
        expect(failing()).toEqual(['foreign-ui']);
    });

    it('fails on an entry without createGlassApp or a dist Tauri does not ship', () => {
        write('src/main.tsx', "createRoot(document.getElementById('root')).render(<App />);");
        expect(failing()).toEqual(['entry']);
    });

    it('fails when the shell stylesheet is never imported, and passes from a stylesheet', () => {
        write(
            'src/main.tsx',
            "import '@duckbugio/glass-ui/styles.css';\ncreateGlassApp({manifest, routes}).mount('#root');",
        );
        expect(failing()).toEqual(['entry']);
        write('src/styles/app.scss', "@import '@duckbugio/glass-shell/styles.css';");
        expect(failing()).toEqual([]);
    });

    it('fails on a Vite config without the preset or with aliases', () => {
        write(
            'vite.config.ts',
            "export default {resolve: {alias: {'@duckbugio/glass-ui': './vendor'}}};",
        );
        expect(failing()).toEqual(['vite']);
    });

    it('fails on lint that skips sources, stylesheets or turns rules off', () => {
        write(
            'eslint.config.js',
            "import {app} from '@duckbugio/glass-config/eslint';\nexport default [{ignores: ['dist/**', 'src/legacy/**']}, ...app];",
        );
        expect(failing()).toEqual(['lint-config']);
        healthyApp();
        write('src/Page.tsx', '// eslint-disable-next-line glass/no-raw-controls');
        expect(failing()).toEqual(['lint-config']);
    });

    it('fails on a copy of the plugin, the SDK or the kit styles', () => {
        write('ios/native-glass/Package.swift', '');
        expect(failing()).toEqual(['copies']);
        rmSync(join(root, 'ios'), {recursive: true});
        write('src/app.scss', '.dg-sidebar { width: 200px; }');
        expect(failing()).toEqual(['copies']);
    });

    it('takes path crates from an app before the release with --local-crates only', () => {
        write('src-tauri/Cargo.lock', lock(null, '0.1.0', null));
        expect(failing()).toEqual(['crates']);
        const checks = doctor(root, {localCrates: true});
        expect(checks.filter((item) => !item.ok)).toEqual([]);
        const lines: string[] = [];
        expect(run(['doctor', '--root', root, '--local-crates'], (line) => lines.push(line))).toBe(
            0,
        );
    });

    it('fails on a local UI kit folder', () => {
        write('src/ui/Tabs.tsx', 'export const Tabs = () => null;');
        expect(failing()).toEqual(['local-kit']);
        rmSync(join(root, 'src/ui'), {recursive: true});
        write('src/components/Card.tsx', 'export const Card = () => null;');
        expect(failing()).toEqual(['local-kit']);
    });

    it("fails on a TODO(duckglass) in a route's page, and lists it elsewhere", () => {
        write(
            'src/routes.tsx',
            "import DebtsPage from './sections/debts/DebtsPage';\nexport const routes = [DebtsPage];\n",
        );
        write('src/sections/debts/DebtsPage.tsx', '// TODO(duckglass): tabs under the strip\n');
        expect(failing()).toEqual(['kit-todos']);
        write('src/sections/debts/DebtsPage.tsx', 'export default () => null;\n');
        write('src/data/rates.ts', '// TODO(duckglass): a rates hook\n');
        expect(failing()).toEqual([]);
        const todos = doctor(root).find((check) => check.id === 'kit-todos');
        expect(todos?.message).toContain('src/data/rates.ts');
    });

    it("lists a row without the entity's menu", () => {
        const rowMenus = () => doctor(root).find((check) => check.id === 'row-menus')?.message;
        write('src/debts/DebtRow.tsx', 'export const DebtRow = () => <RecordItem title="x" />;\n');
        expect(failing()).toEqual([]);
        expect(rowMenus()).toContain('src/debts/DebtRow.tsx');
        write(
            'src/debts/DebtRow.tsx',
            'export const DebtRow = () => <RecordItem title="x" trailing={<RowActionsMenu items={items} />} />;\n',
        );
        expect(failing()).toEqual([]);
        write(
            'src/debts/HistorySheet.tsx',
            'export const History = () => <RecordList items={events} renderItem={() => <RecordItem title="x" />} />;\n',
        );
        expect(failing()).toEqual([]);
        expect(rowMenus()).toBe('every row has its menu');
        write(
            'src/debts/DebtsPage.tsx',
            'export const Debts = () => <RecordList rowLink={link} items={debts} renderItem={() => <RecordItem title="x" />} />;\n',
        );
        expect(rowMenus()).toContain('src/debts/DebtsPage.tsx');
    });

    it("fails on a reference capture copied from the template's", () => {
        const template = readFileSync(
            new URL(
                '../../../templates/app/design/references/list-detail-sheet/list-web-light.png',
                import.meta.url,
            ),
        );
        mkdirSync(join(root, 'design/references'), {recursive: true});
        writeFileSync(join(root, 'design/references/debts-web-light.png'), template);
        expect(failing()).toEqual(['references']);
        writeFileSync(join(root, 'design/references/debts-web-light.png'), 'an own capture');
        expect(failing()).toEqual([]);
    });

    it('fails without AGENTS.md or with a skill of another version', () => {
        write('AGENTS.md', 'Read the README.');
        write('.claude/skills/duckglass/SKILL.md', '---\nname: duckglass\nversion: 0.0.9\n---\n');
        const [skill] = doctor(root).filter((item) => item.id === 'skill');
        expect(skill.ok).toBe(false);
        expect(skill.message).toContain('AGENTS.md');
        expect(skill.message).toContain('0.0.9');
    });

    it('says how to install a missing skill, in CI too', () => {
        rmSync(join(root, '.claude/skills/duckglass'), {recursive: true, force: true});
        const [skill] = doctor(root).filter((item) => item.id === 'skill');
        expect(skill.ok).toBe(false);
        expect(skill.message).toContain('degit duckbugio/duckglass/skills/duckglass#v0.1.0');
        expect(skill.message).toContain('CI');
    });

    it('fails on a transparent window', () => {
        const conf = JSON.parse(readFileSync(join(root, 'src-tauri/tauri.conf.json'), 'utf8'));
        conf.app.windows[0].transparent = true;
        write('src-tauri/tauri.conf.json', json(conf));
        expect(failing()).toEqual(['ios-window']);
    });

    it('fails on a crate version other than the packages', () => {
        write('src-tauri/Cargo.lock', lock(GIT, '0.2.0'));
        expect(failing()).toEqual(['versions']);
    });

    it('fails without the plugin, the capability or the macOS window permissions', () => {
        write('src-tauri/src/lib.rs', 'tauri::Builder::default()');
        write('src-tauri/capabilities/default.json', json({permissions: ['core:default']}));
        write(
            'src-tauri/capabilities/macos-window.json',
            json({platforms: ['macOS'], permissions: []}),
        );
        expect(failing()).toEqual(['plugin', 'capability', 'macos-capability']);
    });

    it('fails when the plugin is granted on one platform or to another window', () => {
        write(
            'src-tauri/capabilities/default.json',
            json({windows: ['main'], platforms: ['iOS'], permissions: ['native-glass:default']}),
        );
        expect(failing()).toEqual(['capability']);
        write(
            'src-tauri/capabilities/default.json',
            json({windows: ['settings'], permissions: ['native-glass:default']}),
        );
        expect(failing()).toEqual(['capability']);
    });

    it('fails on a window without the overlay titlebar', () => {
        write(
            'src-tauri/tauri.conf.json',
            json({build: {frontendDist: '../dist'}, app: {windows: [{label: 'main', title: 'x'}]}}),
        );
        expect(failing()).toEqual(['window']);
    });

    it('fails on a full-screen-only iOS app and a missing iPad orientation', () => {
        write(
            'src-tauri/gen/apple/app_iOS/Info.plist',
            PLIST.replace('<dict>', '<dict><key>UIRequiresFullScreen</key>\n<true/>'),
        );
        write(
            'src-tauri/gen/apple/project.yml',
            PROJECT.replace(/ +- UIInterfaceOrientationLandscapeLeft\n/, ''),
        );
        expect(failing()).toEqual(['ios-scenes', 'ios-orientations']);
    });

    it('fails on an Info.plist generated before the scene manifest', () => {
        write('src-tauri/gen/apple/app_iOS/Info.plist', '<plist><dict></dict></plist>');
        expect(failing()).toEqual(['ios-info-plist']);
    });

    it('fails on an AccentColor that is missing or behind the theme', () => {
        write('src/theme.json', json({accent: '#ff0000'}));
        expect(failing()).toEqual(['accent-color', 'launch-background']);
        rmSync(join(root, 'src-tauri/gen/apple/Assets.xcassets'), {recursive: true});
        write('src/theme.json', json(theme));
        expect(failing()).toEqual(['accent-color', 'launch-background']);
    });

    it('fails on a theme token the installed kit does not declare', () => {
        write(
            'node_modules/@duckbugio/glass-ui/dist/styles.css',
            ':root,.dg-root{--dg-filter-rail-accent:var(--dg-x);--dg-x:color-mix(in srgb,red,blue);--dg-radius:12px}.dg-toast{--dg-toast-bg:#fff}',
        );
        write('src/theme.json', json({...theme, tokens: {'filter-rail-accent': '#8839ed'}}));
        expect(failing()).toEqual([]);
        for (const name of ['filter-accent', 'radius', 'toast-bg']) {
            write('src/theme.json', json({...theme, tokensDark: {[name]: '#8839ed'}}));
            expect(failing()).toEqual(['theme-tokens']);
        }
    });

    it('fails on kit classes, styles, extra scripts or content in index.html', () => {
        for (const html of [
            INDEX.replace('<html lang="en">', '<html class="dg-root">'),
            INDEX.replace('</head>', '<style>body{margin:0}</style></head>'),
            INDEX.replace('</head>', '<link rel="stylesheet" href="/x.css"></head>'),
            INDEX.replace('<div id="root">', '<div id="root" style="height:100%">'),
            INDEX.replace('</body>', '<script src="/vendor.js"></script></body>'),
            INDEX.replace(
                '<div id="root"></div>',
                '<div id="root"><div class="splash"></div></div>',
            ),
            INDEX.replace('<noscript>', '<header>Billing</header><noscript>'),
            INDEX.replace(', viewport-fit=cover', ''),
        ]) {
            write('index.html', html);
            expect(failing(), html).toEqual(['index-html']);
        }
    });

    it('skips the native checks of an app without a Tauri build yet', () => {
        rmSync(join(root, 'src-tauri/Cargo.lock'));
        rmSync(join(root, 'src-tauri/gen'), {recursive: true});
        const checks = doctor(root);
        expect(checks.filter((check) => check.skipped).map((check) => check.id)).toEqual([
            'crates',
            'ios',
        ]);
        expect(checks.every((check) => check.ok)).toBe(true);
    });
});

describe('glass native', () => {
    it('writes the accent and the canvas into the iOS assets and the window', () => {
        const accent = JSON.parse(
            readFileSync(
                join(
                    root,
                    'src-tauri/gen/apple/Assets.xcassets/AccentColor.colorset/Contents.json',
                ),
                'utf8',
            ),
        );
        expect(accent.colors[0].color.components).toMatchObject({
            red: '0.122',
            green: '0.541',
            blue: '0.439',
        });
        expect(accent.colors[1].appearances).toEqual([{appearance: 'luminosity', value: 'dark'}]);
        const conf = JSON.parse(readFileSync(join(root, 'src-tauri/tauri.conf.json'), 'utf8'));
        expect(conf.app.windows[0].backgroundColor).toBe(nativeColors(theme).canvas.light);
        expect(syncNative(root, theme)).toEqual([]);
    });

    it('writes a colour set Xcode reads', () => {
        expect(JSON.parse(colorSet('#000000', '#ffffff')).colors[1].color.components.red).toBe(
            '1.000',
        );
    });
});

it('reads Cargo.lock packages', () => {
    expect(lockPackages(lock('git+x', '0.1.0', null))).toEqual([
        {name: 'tauri-plugin-native-glass', version: '0.1.0', source: undefined},
        {name: 'wry', version: '0.57.0', source: 'git+x'},
    ]);
});
