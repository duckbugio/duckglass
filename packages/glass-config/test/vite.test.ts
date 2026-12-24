import {runInNewContext} from 'node:vm';
import postcss from 'postcss';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {canvasColors, glass, glassConfig, prePaintTags, textScale} from '../src/vite.js';

afterEach(() => vi.unstubAllEnvs());

const scale = async (css: string) =>
    (await postcss([textScale()]).process(css, {from: undefined})).css;

describe('textScale', () => {
    it('multiplies text sizes by --dg-text-scale and leaves the rest', async () => {
        expect(await scale('a{font-size:17px;padding:17px}')).toBe(
            'a{font-size:calc(17px * var(--dg-text-scale, 1));padding:17px}',
        );
        expect(await scale('a{font:600 13px/18px x}')).toBe(
            'a{font:600 calc(13px * var(--dg-text-scale, 1))/calc(18px * var(--dg-text-scale, 1)) x}',
        );
        expect(await scale(':root{--dg-type-body:17px;--dg-space-4:16px}')).toBe(
            ':root{--dg-type-body:calc(17px * var(--dg-text-scale, 1));--dg-space-4:16px}',
        );
        expect(await scale('a{line-height:1.4;font-size:var(--dg-type-body)}')).toBe(
            'a{line-height:1.4;font-size:var(--dg-type-body)}',
        );
    });

    it('does not scale twice', async () => {
        const once = await scale('a{font-size:17px}');
        expect(await scale(once)).toBe(once);
    });
});

describe('glass()', () => {
    it('scales text only in the iOS bundle by default', () => {
        expect(glassConfig().css).toBeUndefined();
        vi.stubEnv('TAURI_ENV_PLATFORM', 'ios');
        expect(glassConfig().css?.postcss).toBeTruthy();
        vi.stubEnv('TAURI_ENV_PLATFORM', 'darwin');
        expect(glassConfig().css).toBeUndefined();
        expect(glassConfig({textScale: true}).css?.postcss).toBeTruthy();
    });

    it('dedupes React, the router and the kit, and exposes TAURI_ENV_ to the app', () => {
        const config = glassConfig({dedupe: ['zustand']});
        expect(config.resolve?.dedupe).toEqual(
            expect.arrayContaining([
                'react',
                'react-router',
                '@duckbugio/glass-ui',
                '@duckbugio/glass-intl',
                'zustand',
            ]),
        );
        expect(config.envPrefix).toEqual(['VITE_', 'TAURI_ENV_']);
        expect(config.server).toMatchObject({port: 5173, strictPort: true});
    });

    it("resolves @/ to the app's src only when asked, and to nothing else", () => {
        expect(glassConfig().resolve?.alias).toBeUndefined();
        const alias = glassConfig({srcAlias: true}, {root: '/app'}).resolve?.alias as {
            find: RegExp;
            replacement: string;
        }[];
        expect(alias).toHaveLength(1);
        expect('@/shared/x'.replace(alias[0].find, alias[0].replacement)).toBe('/app/src/shared/x');
        expect(alias[0].find.test('@duckbugio/glass-ui')).toBe(false);
    });

    it("inlines the kit in an app's tests, so it reads the platform as the build does", () => {
        const {test} = glassConfig() as {test?: {server: {deps: {inline: RegExp[]}}}};
        const inline = test?.server.deps.inline ?? [];
        expect(
            inline.some((pattern) =>
                pattern.test('/node_modules/@duckbugio/glass-ui/dist/index.js'),
            ),
        ).toBe(true);
        expect(inline.some((pattern) => pattern.test('/node_modules/react/index.js'))).toBe(false);
    });

    it('serves on the Tauri dev host with its HMR socket', () => {
        vi.stubEnv('TAURI_DEV_HOST', '192.168.1.5');
        expect(glassConfig({port: 1420}).server).toMatchObject({
            host: '192.168.1.5',
            port: 1420,
            hmr: {protocol: 'ws', host: '192.168.1.5', port: 1421},
        });
    });

    it('keeps a port given on the command line, with its HMR port', () => {
        vi.stubEnv('TAURI_DEV_HOST', '192.168.1.5');
        expect(glassConfig({port: 1420}, {server: {port: 5174}}).server).toMatchObject({
            port: 5174,
            strictPort: true,
            hmr: {port: 5175},
        });
    });

    it('lets `vite --port` win over the preset in a resolved config', async () => {
        const {resolveConfig} = await import('vite');
        const resolved = await resolveConfig(
            {configFile: false, plugins: [glass()], server: {port: 5199}},
            'serve',
        );
        expect(resolved.server.port).toBe(5199);
        expect(resolved.server.strictPort).toBe(true);
    });

    it('refuses an accent that is not #rrggbb', () => {
        expect(() => glass({theme: {accent: 'teal'}})).toThrow(/#rrggbb/);
    });
});

describe('pre-paint tags', () => {
    it('paints the shell canvas of both themes and resolves the stored theme before the bundle', () => {
        const theme = {accent: '#1f8a70', accentDark: '#3cc79b'};
        const [style, script] = prePaintTags(theme);
        const canvas = canvasColors(theme);
        expect(style.injectTo).toBe('head');
        expect(style.children).toContain(`html.dg-shell-canvas{background:${canvas.light}`);
        expect(style.children).toContain(
            `html.dg-shell-canvas.dg-root_theme_dark{background:${canvas.dark}`,
        );
        expect(style.children).toContain('--dg-accent:#1f8a70;--dg-accent-dark:#3cc79b;');
        expect(script.children).toContain('dg.appearance.theme');
    });

    it('puts the status colours before the first paint and rejects a bad one', () => {
        const [style] = prePaintTags({success: '#1f8a70', dangerDark: '#ff6369'});
        expect(style.children).toContain('--dg-success:#1f8a70;--dg-success-dark:#1f8a70;');
        expect(style.children).toContain('--dg-danger-dark:#ff6369;');
        expect(() => prePaintTags({warning: 'orange'})).toThrow(/theme.warning/);
    });

    it("puts the app's token values before the first paint, dark over light", () => {
        const [style] = prePaintTags({
            tokens: {'filter-rail-accent': '#8839ed', 'text-accent': '#6f32d2'},
            tokensDark: {'text-accent': '#b28cff'},
        });
        expect(style.children).toContain(
            ':root:root,.dg-root.dg-root,[data-theme=light][data-theme=light]{--dg-filter-rail-accent:#8839ed;--dg-text-accent:#6f32d2;}',
        );
        expect(style.children).toContain(
            '.dg-root.dg-root_theme_dark,[data-theme=dark][data-theme=dark]{--dg-filter-rail-accent:#8839ed;--dg-text-accent:#b28cff;}',
        );
        expect(prePaintTags()[0].children).not.toContain(':root:root');
    });

    it('keeps the launch picture on the page until the app renders', () => {
        const [style] = prePaintTags(undefined, {
            svg: '<svg id="light"/>',
            svgDark: '<svg id="dark"/>',
            width: 77,
            height: 50,
        });
        const css = style.children as string;
        expect(css).toContain('#root:empty::before{');
        expect(css).toContain('center/77px 50px no-repeat');
        expect(css).toContain('html.dg-root_theme_dark #root:empty::before{');
        // Nothing in the picture can close the style element it stands in.
        expect(css).not.toContain('<');
        expect(prePaintTags()[0].children).not.toContain('#root');
    });

    it('rejects a token that is not a kit colour an app may set', () => {
        expect(() => prePaintTags({tokens: {'filter-rail-accent': 'purple'}})).toThrow(
            /theme.tokens.filter-rail-accent/,
        );
        for (const name of [
            '--dg-text-accent',
            'accent',
            'accent-tone',
            'success-dark',
            'safe-top',
            'Text',
        ])
            expect(() => prePaintTags({tokens: {[name]: '#8839ed'}})).toThrow(/not a kit colour/);
        expect(() => prePaintTags({tokens: {'text-accent': '#8839ed80'}})).not.toThrow();
    });

    it('runs the theme script against storage and the device scheme', () => {
        const [, script] = prePaintTags();
        const run = (stored: string | null, dark: boolean) => {
            const classes = new Set<string>();
            const html = {
                classList: {add: (...names: string[]) => names.forEach((n) => classes.add(n))},
                style: {colorScheme: ''},
            };
            const window = {matchMedia: () => ({matches: dark})};
            runInNewContext(script.children as string, {
                document: {documentElement: html},
                localStorage: {getItem: () => stored},
                window,
                matchMedia: window.matchMedia,
            });
            return [[...classes].join(' '), html.style.colorScheme];
        };
        expect(run(null, true)).toEqual(['dg-root dg-root_theme_dark dg-shell-canvas', 'dark']);
        expect(run('light', true)).toEqual([
            'dg-root dg-root_theme_light dg-shell-canvas',
            'light',
        ]);
        expect(run('dark', false)[1]).toBe('dark');
        expect(run('system', false)[1]).toBe('light');
    });

    it('mixes the canvas from the accent as the shell does', () => {
        expect(canvasColors()).toEqual({light: '#edf0f7', dark: '#121621'});
    });
});
