import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {type GlassThemeInput, assertTheme, canvasColors, hexChannels} from './theme.js';

/** The iOS project's asset catalogue, as `tauri ios init` writes it. */
export const appleAssets = (root: string) => join(root, 'src-tauri/gen/apple/Assets.xcassets');

/** The colour set the system reads for the app's tint (`ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME`). */
export const ACCENT_COLOR_SET = 'AccentColor.colorset';
/** The colour set the launch screen and the window paint before the web content. */
export const CANVAS_COLOR_SET = 'LaunchBackground.colorset';

const component = (value: number) => (value / 255).toFixed(3);

/** An Xcode colour set with a light and a dark sRGB value. */
export function colorSet(light: string, dark: string): string {
    const color = (hex: string) => {
        const [red, green, blue] = hexChannels(hex);
        return {
            'color-space': 'srgb',
            components: {
                alpha: '1.000',
                red: component(red),
                green: component(green),
                blue: component(blue),
            },
        };
    };
    return `${JSON.stringify(
        {
            colors: [
                {color: color(light), idiom: 'universal'},
                {
                    appearances: [{appearance: 'luminosity', value: 'dark'}],
                    color: color(dark),
                    idiom: 'universal',
                },
            ],
            info: {author: 'glass', version: 1},
        },
        null,
        2,
    )}\n`;
}

/** The colours the native project must carry for a theme. */
export function nativeColors(theme: GlassThemeInput) {
    assertTheme(theme);
    const accent = theme.accent ?? '#2f6fed';
    return {
        accent: {light: accent, dark: theme.accentDark ?? accent},
        canvas: canvasColors(theme),
    };
}

/** Reads the app's theme file (`src/theme.json` by default): `{accent, accentDark}`. */
export function readTheme(root: string, file = 'src/theme.json'): GlassThemeInput | null {
    const path = join(root, file);
    if (!existsSync(path)) return null;
    const theme = JSON.parse(readFileSync(path, 'utf8')) as GlassThemeInput;
    assertTheme(theme);
    return theme;
}

const writeIfChanged = (path: string, content: string) => {
    if (existsSync(path) && readFileSync(path, 'utf8') === content) return false;
    writeFileSync(path, content);
    return true;
};

/**
 * Writes the theme into the native projects: the iOS `AccentColor` (the system tint of
 * sheets, pickers, menus, alerts and the caret before and besides the plugin's `set_tint`) and
 * `LaunchBackground` (the launch screen) colour sets, and the window `backgroundColor` in
 * tauri.conf.json (the light canvas: the window before the page's first paint; the shell's
 * pre-paint style covers dark from the first frame of the page). Returns the files changed.
 */
export function syncNative(root: string, theme: GlassThemeInput): string[] {
    const colors = nativeColors(theme);
    const changed: string[] = [];
    const assets = appleAssets(root);
    if (existsSync(dirname(assets))) {
        for (const [name, pair] of [
            [ACCENT_COLOR_SET, colors.accent],
            [CANVAS_COLOR_SET, colors.canvas],
        ] as const) {
            const folder = join(assets, name);
            mkdirSync(folder, {recursive: true});
            const file = join(folder, 'Contents.json');
            if (writeIfChanged(file, colorSet(pair.light, pair.dark))) changed.push(file);
        }
    }
    const confPath = join(root, 'src-tauri/tauri.conf.json');
    if (existsSync(confPath)) {
        const conf = JSON.parse(readFileSync(confPath, 'utf8')) as {
            app?: {windows?: Array<Record<string, unknown>>};
        };
        for (const window of conf.app?.windows ?? []) window.backgroundColor = colors.canvas.light;
        if (writeIfChanged(confPath, `${JSON.stringify(conf, null, 2)}\n`)) changed.push(confPath);
    }
    return changed;
}
