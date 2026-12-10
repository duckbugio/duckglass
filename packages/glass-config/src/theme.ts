/**
 * The app's brand input (docs/ARCHITECTURE.md section 6): the accent, and optionally the accent
 * on dark surfaces. The same object goes to `createGlassApp({theme})`, to `glass({theme})` and to
 * `glass native`, so the web, the static page and the native project derive one colour.
 */
export type GlassThemeInput = {
    accent?: string;
    accentDark?: string;
    /**
     * How rows are separated: `fade` (default) thins out at both ends, `plain` is a flat line.
     * A string, so a `theme.json` import fits; `glass doctor` and the Vite preset reject others.
     */
    divider?: string;
};

/** The kit's default accent (`--dg-accent`). */
export const DEFAULT_ACCENT = '#2f6fed';

/** The neutral canvas and how much of the accent tints it, per appearance. */
const CANVAS = {light: {base: '#f5f5f7', accent: 0.04}, dark: {base: '#101014', accent: 0.06}};

const HEX = /^#[\da-f]{6}$/i;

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
 * Throws on an accent that is not `#rrggbb` (native colour assets need one exact colour) and on a
 * divider other than `fade` or `plain`.
 */
export function assertTheme(theme: GlassThemeInput): void {
    for (const key of ['accent', 'accentDark'] as const) {
        const value = theme[key];
        if (value !== undefined && !HEX.test(value))
            throw new Error(`theme.${key} must be a #rrggbb colour, got ${JSON.stringify(value)}`);
    }
    if (theme.divider !== undefined && theme.divider !== 'fade' && theme.divider !== 'plain')
        throw new Error(
            `theme.divider must be "fade" or "plain", got ${JSON.stringify(theme.divider)}`,
        );
}
