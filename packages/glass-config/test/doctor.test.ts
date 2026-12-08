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

const lock = (wrySource?: string, plugin = '0.1.0') => `version = 4

[[package]]
name = "tauri-plugin-native-glass"
version = "${plugin}"

[[package]]
name = "wry"
version = "0.57.0"
${wrySource ? `source = "${wrySource}"\n` : ''}checksum = "abc"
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

/** A healthy app, as the template is. */
function healthyApp() {
    write(
        'package.json',
        json({dependencies: {'@duckbug/glass-ui': '0.1.0', '@duckbug/glass-shell': '0.1.0'}}),
    );
    for (const name of ['glass-ui', 'glass-shell', 'glass-native'])
        write(`node_modules/@duckbug/${name}/package.json`, json({name, version: '0.1.0'}));
    write('src/theme.json', json(theme));
    write('index.html', '<html><body><div id="root"></div></body></html>');
    write('src-tauri/src/lib.rs', '.plugin(tauri_plugin_native_glass::init())');
    write('src-tauri/Cargo.lock', lock());
    write(
        'src-tauri/capabilities/default.json',
        json({permissions: ['core:default', 'native-glass:default']}),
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
            app: {windows: [{titleBarStyle: 'Overlay', hiddenTitle: true, acceptFirstMouse: true}]},
        }),
    );
    write('src-tauri/gen/apple/project.yml', PROJECT);
    write('src-tauri/gen/apple/app_iOS/Info.plist', '<plist><dict></dict></plist>');
    write('src-tauri/gen/apple/LaunchScreen.storyboard', '<color name="LaunchBackground"/>');
    syncNative(root, theme);
}

const failing = () =>
    doctor(root)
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

    it('accepts wry from duckglass by git tag and refuses crates.io', () => {
        write(
            'src-tauri/Cargo.lock',
            lock('git+https://github.com/duckbugio/duckglass?tag=v0.1.0#abc'),
        );
        expect(failing()).toEqual([]);
        write(
            'src-tauri/Cargo.lock',
            lock('registry+https://github.com/rust-lang/crates.io-index'),
        );
        expect(failing()).toEqual(['wry']);
    });

    it('fails on a crate version other than the packages', () => {
        write('src-tauri/Cargo.lock', lock(undefined, '0.2.0'));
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

    it('fails on a window without the overlay titlebar', () => {
        write('src-tauri/tauri.conf.json', json({app: {windows: [{title: 'x'}]}}));
        expect(failing()).toEqual(['window']);
    });

    it('fails on a full-screen-only iOS app and a missing iPad orientation', () => {
        write('src-tauri/gen/apple/app_iOS/Info.plist', '<key>UIRequiresFullScreen</key>\n<true/>');
        write(
            'src-tauri/gen/apple/project.yml',
            PROJECT.replace(/ +- UIInterfaceOrientationLandscapeLeft\n/, ''),
        );
        expect(failing()).toEqual(['ios-scenes', 'ios-orientations']);
    });

    it('fails on an AccentColor that is missing or behind the theme', () => {
        write('src/theme.json', json({accent: '#ff0000'}));
        expect(failing()).toEqual(['accent-color', 'launch-background']);
        rmSync(join(root, 'src-tauri/gen/apple/Assets.xcassets'), {recursive: true});
        write('src/theme.json', json(theme));
        expect(failing()).toEqual(['accent-color', 'launch-background']);
    });

    it('fails on kit or Gravity classes in index.html', () => {
        write('index.html', '<html class="dg-root"><body class="g-root"></body></html>');
        expect(failing()).toEqual(['index-html']);
    });

    it('skips the native checks of an app without a Tauri build yet', () => {
        rmSync(join(root, 'src-tauri/Cargo.lock'));
        rmSync(join(root, 'src-tauri/gen'), {recursive: true});
        const checks = doctor(root);
        expect(checks.filter((check) => check.skipped).map((check) => check.id)).toEqual([
            'wry',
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
    expect(lockPackages(lock('git+x'))).toEqual([
        {name: 'tauri-plugin-native-glass', version: '0.1.0', source: undefined},
        {name: 'wry', version: '0.57.0', source: 'git+x'},
    ]);
});
