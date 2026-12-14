import type {GlassTheme} from './createGlassApp';

/** The status colours a theme may set; each has a `…Dark` counterpart. */
export const TONES = ['success', 'danger', 'warning', 'info'] as const;

/**
 * The custom properties a theme's status colours set, `--dg-success` and `--dg-success-dark` and
 * so on. A colour given without its dark counterpart serves both appearances, so an app's own
 * green never meets the kit's default dark green.
 */
export function toneProperties(theme?: GlassTheme): Record<string, string> {
    const properties: Record<string, string> = {};
    for (const tone of TONES) {
        const light = theme?.[tone];
        const dark = theme?.[`${tone}Dark`] ?? light;
        if (light) properties[`--dg-${tone}`] = light;
        if (dark) properties[`--dg-${tone}-dark`] = dark;
    }
    return properties;
}

const TOKEN_NAME = /^[a-z][a-z\d]*(-[a-z\d]+)*$/;
const TOKEN_COLOUR = /^#[\da-f]{6}([\da-f]{2})?$/i;
const RESERVED_TOKEN = /^(accent|success|danger|warning|info)(-.*)?$|^(safe|native)-/;

/**
 * The CSS that applies the app's own values for kit colour tokens (`tokens`, `tokensDark`, keyed
 * without `--dg-`) over the kit's: the same text the Vite preset puts in `<head>` before the first
 * paint (a test keeps the two equal). The kit declares its tokens one class deep; doubled selectors
 * outrank them. A dark surface takes `tokens` too, with `tokensDark` over it.
 */
export function tokenCss(theme?: GlassTheme): string {
    // The same rule as the preset's `assertTheme`: the values are written into a style sheet.
    for (const key of ['tokens', 'tokensDark'] as const)
        for (const [name, value] of Object.entries(theme?.[key] ?? {}))
            if (!TOKEN_NAME.test(name) || RESERVED_TOKEN.test(name) || !TOKEN_COLOUR.test(value))
                throw new Error(
                    `theme.${key}.${name} is not a kit colour token set to #rrggbb[aa]`,
                );
    const prefix = (tokens: Record<string, string> = {}) =>
        Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`--dg-${name}`, value]));
    const light = prefix(theme?.tokens);
    const dark = prefix(theme?.tokensDark);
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
