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
