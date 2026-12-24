import {resolve as resolvePath} from 'node:path';
import type {Plugin as PostcssPlugin} from 'postcss';
import type {HtmlTagDescriptor, Plugin, UserConfig} from 'vite';
import {
    type GlassThemeInput,
    assertTheme,
    canvasColors,
    tokenCss,
    toneProperties,
} from './theme.js';

export {type GlassThemeInput, TONES, canvasColors, toneProperties} from './theme.js';

/**
 * The launch screen's picture on the page itself, from the first paint until the app renders into
 * `#root`: the launch screen, the page and the startup splash then read as one still picture.
 */
export type GlassSplash = {
    /** The picture as SVG text, drawn in the middle of the screen. */
    svg: string;
    /** The same for the dark theme; `svg` by default. */
    svgDark?: string;
    /** Its size on the launch screen, in CSS pixels. */
    width: number;
    height: number;
};

/** Options of the `glass()` Vite preset. */
export type GlassViteOptions = {
    /** The app's accent, the same object `createGlassApp({theme})` takes. */
    theme?: GlassThemeInput;
    /** The launch screen's picture, kept on the page until the app renders. None by default. */
    splash?: GlassSplash;
    /**
     * Multiply every text size by `--dg-text-scale` (Dynamic Type on iPad, whose WebKit ignores
     * `-webkit-text-size-adjust`). `'ios'` (default): only in the iOS bundle
     * (`TAURI_ENV_PLATFORM=ios`), so the web and macOS bundles do not pay for it.
     */
    textScale?: 'ios' | boolean;
    /** The dev server port `tauri dev` loads (`build.devUrl` in tauri.conf.json). Default 5173. */
    port?: number;
    /** Packages to dedupe besides the kit's own and React. */
    dedupe?: string[];
    /**
     * Resolve `@/…` to `src/…`, for an app that already imports that way everywhere (the
     * tsconfig needs the same `paths`). The only alias the preset allows: an app's own config
     * declares none, so nothing can point the kit at a copy.
     */
    srcAlias?: boolean;
};

/** Packages that must resolve to one copy: two copies of a context provider break the app. */
export const GLASS_DEDUPE = [
    'react',
    'react-dom',
    'react-router',
    '@duckbugio/glass-intl',
    '@duckbugio/glass-ui',
    '@duckbugio/glass-native',
    '@duckbugio/glass-icons',
    '@duckbugio/glass-shell',
    '@tauri-apps/api',
];

/** The kit's storage key of the theme preference (`@duckbugio/glass-ui/appearance`). */
const THEME_KEY = 'dg.appearance.theme';
/** The shell's canvas class (`SHELL_CANVAS_CLASS`). */
const CANVAS_CLASS = 'dg-shell-canvas';

const TEXT_PROPS =
    /^(font|font-size|line-height|--dg-type-[\w-]+|--[\w-]*(font-size|line-height))$/;
const PX = /(?<![\w.-])(\d*\.?\d+)px/g;

/**
 * The Dynamic Type PostCSS step: `17px` in a text property becomes
 * `calc(17px * var(--dg-text-scale, 1))`. The kit's `installDynamicType` sets the scale on iPad;
 * everywhere else the fallback keeps sizes as written.
 */
export const textScale = (): PostcssPlugin => ({
    postcssPlugin: 'glass-text-scale',
    Declaration(declaration) {
        if (!TEXT_PROPS.test(declaration.prop)) return;
        if (declaration.value.includes('--dg-text-scale')) return;
        PX.lastIndex = 0;
        if (!PX.test(declaration.value)) return;
        PX.lastIndex = 0;
        declaration.assign({
            value: declaration.value.replace(
                PX,
                (_match, size: string) => `calc(${size}px * var(--dg-text-scale, 1))`,
            ),
        });
    },
});

const svgUrl = (svg: string) =>
    `url("data:image/svg+xml,${encodeURIComponent(svg.trim()).replace(/'/g, '%27')}")`;

/** A picture of the empty `#root`: it goes with the app's first render, and needs no markup. */
const splashCss = ({svg, svgDark, width, height}: GlassSplash) =>
    [
        `#root:empty::before{content:"";position:fixed;inset:0;pointer-events:none;`,
        `background:${svgUrl(svg)} center/${width}px ${height}px no-repeat}`,
        svgDark
            ? `html.dg-root_theme_dark #root:empty::before{background-image:${svgUrl(svgDark)}}`
            : '',
    ].join('');

/**
 * The style and script the preset puts in `<head>` (after `<meta charset>`, before `<body>`): the
 * shell's canvas in both themes and the theme class resolved from the stored preference, before
 * the first paint. So the first frame is already the colour the shell paints (the native window
 * and launch screen use the same pair through `glass native`).
 */
export function prePaintTags(
    theme: GlassThemeInput = {},
    splash?: GlassSplash,
): HtmlTagDescriptor[] {
    assertTheme(theme);
    const canvas = canvasColors(theme);
    const accent = [
        theme.accent ? `--dg-accent:${theme.accent};` : '',
        theme.accentDark ? `--dg-accent-dark:${theme.accentDark};` : '',
        ...Object.entries(toneProperties(theme)).map(([name, value]) => `${name}:${value};`),
    ].join('');
    const style = [
        accent ? `:root{${accent}}` : '',
        `html.${CANVAS_CLASS}{background:${canvas.light};color-scheme:light}`,
        `html.${CANVAS_CLASS}.dg-root_theme_dark{background:${canvas.dark};color-scheme:dark}`,
        tokenCss(theme),
        `html.${CANVAS_CLASS} body{background:transparent}`,
        'body{margin:0}',
        // Without script (or before it runs) the device scheme decides.
        `@media (prefers-color-scheme:dark){html:not(.dg-root_theme_light){background:${canvas.dark}}}`,
        splash ? splashCss(splash) : '',
    ].join('');
    const script = [
        '(function(){var d=document.documentElement,p=null;',
        `try{p=localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){}`,
        "var m=window.matchMedia&&matchMedia('(prefers-color-scheme: dark)');",
        "var t=p==='dark'||(p!=='light'&&!!(m&&m.matches))?'dark':'light';",
        `d.classList.add('dg-root','dg-root_theme_'+t,${JSON.stringify(CANVAS_CLASS)});`,
        'd.style.colorScheme=t})();',
    ].join('');
    return [
        {tag: 'style', attrs: {'data-glass': 'canvas'}, children: style, injectTo: 'head'},
        {tag: 'script', attrs: {'data-glass': 'theme'}, children: script, injectTo: 'head'},
    ];
}

/**
 * The config the preset merges into the app's own. `user` is the app's config with the CLI
 * flags in it: a port given there (`vite --port 5174`) wins over the preset's, since what a
 * plugin returns is merged over the user's config.
 */
export function glassConfig(options: GlassViteOptions = {}, user: UserConfig = {}): UserConfig {
    const platform = process.env.TAURI_ENV_PLATFORM;
    const scale = options.textScale ?? 'ios';
    const scaled = scale === 'ios' ? platform === 'ios' : scale;
    const host = process.env.TAURI_DEV_HOST;
    const port = user.server?.port ?? options.port ?? 5173;
    // Vitest runs a dependency in Node as it is; the kit reads `import.meta.env` (the platform),
    // which only Vite fills in. Inline the kit so an app's tests see what its build sees.
    const test = {server: {deps: {inline: [/@duckbugio\/glass-/]}}};
    return {
        clearScreen: false,
        ...({test} as UserConfig),
        // TAURI_ENV_PLATFORM tells the kit which native presentation to draw.
        envPrefix: ['VITE_', 'TAURI_ENV_'],
        resolve: {
            dedupe: [...GLASS_DEDUPE, ...(options.dedupe ?? [])],
            ...(options.srcAlias
                ? {alias: [{find: /^@\//, replacement: `${resolvePath(user.root ?? '.', 'src')}/`}]}
                : {}),
        },
        ...(scaled ? {css: {postcss: {plugins: [textScale()]}}} : {}),
        server: {
            port,
            strictPort: true,
            ...(host ? {host, hmr: {protocol: 'ws', host, port: port + 1}} : {}),
            watch: {ignored: ['**/src-tauri/**']},
        },
        build: {
            // The system WebKit of the native shells; the browsers follow the app's browserslist.
            ...(platform ? {target: 'safari18'} : {}),
            sourcemap: Boolean(process.env.TAURI_ENV_DEBUG),
            // The kit and the shell are one chunk of about 600 kB, loaded from the app bundle.
            chunkSizeWarningLimit: 1024,
        },
    };
}

/**
 * The duckglass Vite preset: the Dynamic Type text-scale PostCSS step for the iOS bundle, the
 * pre-paint theme and canvas in `index.html`, one copy of React, the router and the kit, and the
 * dev server `tauri dev` expects.
 *
 * ```ts
 * export default defineConfig({plugins: [glass({theme})]});
 * ```
 */
export function glass(options: GlassViteOptions = {}): Plugin[] {
    assertTheme(options.theme ?? {});
    return [
        {name: 'glass:config', config: (user) => glassConfig(options, user)},
        {
            name: 'glass:pre-paint',
            transformIndexHtml: {
                order: 'pre',
                handler: () => prePaintTags(options.theme, options.splash),
            },
        },
    ];
}
