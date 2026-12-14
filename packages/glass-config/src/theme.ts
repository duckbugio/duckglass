/**
 * The app's brand input (docs/ARCHITECTURE.md section 6): the accent, and optionally the accent
 * on dark surfaces. The same object goes to `createGlassApp({theme})`, to `glass({theme})` and to
 * `glass native`, so the web, the static page and the native project derive one colour.
 */
export type GlassThemeInput = {
    accent?: string;
    accentDark?: string;
    /**
     * Status colours (`--dg-success` and the rest): iOS's system colours by default. One colour
     * serves both appearances; the `…Dark` one, when given, is used on dark surfaces.
     */
    success?: string;
    successDark?: string;
    danger?: string;
    dangerDark?: string;
    warning?: string;
    warningDark?: string;
    info?: string;
    infoDark?: string;
    /**
     * How rows are separated: `fade` (default) thins out at both ends, `plain` is a flat line.
     * A string, so a `theme.json` import fits; `glass doctor` and the Vite preset reject others.
     */
    divider?: string;
    /**
     * The app's own values for the kit's colour tokens, keyed by name without `--dg-`
     * (`{"filter-rail-accent": "#8839ed"}`): a brand literal where the kit's derivation from
     * the accent is not the colour the brand uses. One value serves both appearances; one in
     * `tokensDark` replaces it on dark surfaces. This is the app's only way to set a kit token:
     * CSS that declares one is a lint error, since it bypasses the native probes and breaks
     * silently when the kit renames the token.
     */
    tokens?: Record<string, string>;
    tokensDark?: Record<string, string>;
};

/** The kit's default accent (`--dg-accent`). */
export const DEFAULT_ACCENT = '#2f6fed';

/** The neutral canvas and how much of the accent tints it, per appearance. */
const CANVAS = {light: {base: '#f5f5f7', accent: 0.04}, dark: {base: '#101014', accent: 0.06}};

const HEX = /^#[\da-f]{6}$/i;
/** A token colour may carry alpha: `#rrggbb` or `#rrggbbaa`. */
const TOKEN_COLOUR = /^#[\da-f]{6}([\da-f]{2})?$/i;
const TOKEN_NAME = /^[a-z][a-z\d]*(-[a-z\d]+)*$/;
/**
 * Tokens `tokens` cannot set: the brand and status inputs and their ramps (`accent-tone`) have
 * their own keys, and shell measurements are not colours.
 */
const RESERVED_TOKEN = /^(accent|success|danger|warning|info)(-.*)?$|^(safe|native)-/;

/** The status colours a theme may set; each has a `…Dark` counterpart. */
export const TONES = ['success', 'danger', 'warning', 'info'] as const;

/**
 * The custom properties a theme's status colours set, `--dg-success` and `--dg-success-dark` and
 * so on. A colour given without its dark counterpart serves both appearances, so an app's own
 * green never meets the kit's default dark green.
 */
export function toneProperties(theme?: GlassThemeInput): Record<string, string> {
    const properties: Record<string, string> = {};
    for (const tone of TONES) {
        const light = theme?.[tone];
        const dark = theme?.[`${tone}Dark`] ?? light;
        if (light) properties[`--dg-${tone}`] = light;
        if (dark) properties[`--dg-${tone}-dark`] = dark;
    }
    return properties;
}

/** `#rrggbb` as three 0..255 channels; anything else is the default accent. */
export const hexChannels = (hex: string | undefined): [number, number, number] => {
    const value = hex && HEX.test(hex.trim()) ? hex.trim().slice(1) : DEFAULT_ACCENT.slice(1);
    return [0, 2, 4].map((at) => parseInt(value.slice(at, at + 2), 16)) as [number, number, number];
};

const mix = (accent: string, base: string, share: number) =>
    `#${hexChannels(accent)
        .map((channel, index) =>
            Math.round(channel * share + hexChannels(base)[index] * (1 - share))
                .toString(16)
                .padStart(2, '0'),
        )
        .join('')}`;

/**
 * The shell's canvas colours as hex: the values `--dg-shell-canvas` resolves to, and the same
 * pair `@duckbugio/glass-shell`'s `canvasColors` returns (a test keeps the two equal).
 */
export function canvasColors(theme?: GlassThemeInput): {light: string; dark: string} {
    const accent = theme?.accent ?? DEFAULT_ACCENT;
    return {
        light: mix(accent, CANVAS.light.base, CANVAS.light.accent),
        dark: mix(theme?.accentDark ?? accent, CANVAS.dark.base, CANVAS.dark.accent),
    };
}

/**
 * The app's token values as two rule bodies' worth of custom properties: `light` applies in both
 * appearances, `dark` replaces it on dark surfaces.
 */
export function tokenProperties(theme?: GlassThemeInput): {
    light: Record<string, string>;
    dark: Record<string, string>;
} {
    const prefix = (tokens: Record<string, string> = {}) =>
        Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`--dg-${name}`, value]));
    return {light: prefix(theme?.tokens), dark: prefix(theme?.tokensDark)};
}

/**
 * The CSS that applies the app's tokens over the kit's. The kit declares its tokens on `:root`,
 * `.dg-root`, `.dg-root_theme_*` and `[data-theme=*]` (a toast or menu in the other appearance),
 * all one class deep; doubled selectors outrank them wherever the stylesheets land. A dark surface
 * takes `tokens` too, with `tokensDark` over it.
 */
export function tokenCss(theme?: GlassThemeInput): string {
    const {light, dark} = tokenProperties(theme);
    const body = (properties: Record<string, string>) =>
        Object.entries(properties)
            .map(([name, value]) => `${name}:${value};`)
            .join('');
    if (!Object.keys(light).length && !Object.keys(dark).length) return '';
    return [
        `:root:root,.dg-root.dg-root,[data-theme=light][data-theme=light]{${body(light)}}`,
        `.dg-root.dg-root_theme_dark,[data-theme=dark][data-theme=dark]{${body({...light, ...dark})}}`,
    ].join('');
}

/** Throws unless `tokens` maps kit colour token names an app may set to `#rrggbb[aa]`. */
function assertTokens(key: 'tokens' | 'tokensDark', tokens: unknown): void {
    if (tokens === undefined) return;
    if (typeof tokens !== 'object' || tokens === null || Array.isArray(tokens))
        throw new Error(`theme.${key} must map token names to colours`);
    for (const [name, value] of Object.entries(tokens)) {
        if (!TOKEN_NAME.test(name) || RESERVED_TOKEN.test(name))
            throw new Error(
                `theme.${key}: "${name}" is not a kit colour token an app may set (a name without --dg-; the accent and status colours have their own keys)`,
            );
        if (typeof value !== 'string' || !TOKEN_COLOUR.test(value))
            throw new Error(
                `theme.${key}.${name} must be a #rrggbb or #rrggbbaa colour, got ${JSON.stringify(value)}`,
            );
    }
}

/**
 * Throws on an accent that is not `#rrggbb` (native colour assets need one exact colour), on a
 * divider other than `fade` or `plain`, and on a token that is not a colour an app may set.
 */
export function assertTheme(theme: GlassThemeInput): void {
    const colours = ['accent', 'accentDark', ...TONES.flatMap((tone) => [tone, `${tone}Dark`])];
    for (const key of colours as (keyof GlassThemeInput)[]) {
        const value = theme[key] as string | undefined;
        if (value !== undefined && !HEX.test(value))
            throw new Error(`theme.${key} must be a #rrggbb colour, got ${JSON.stringify(value)}`);
    }
    for (const key of ['tokens', 'tokensDark'] as const) assertTokens(key, theme[key]);
    if (theme.divider !== undefined && theme.divider !== 'fade' && theme.divider !== 'plain')
        throw new Error(
            `theme.divider must be "fade" or "plain", got ${JSON.stringify(theme.divider)}`,
        );
}
