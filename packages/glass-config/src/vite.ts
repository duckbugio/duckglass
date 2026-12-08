/** Options of the `glass()` Vite preset. */
export type GlassViteOptions = Record<string, never>;

/**
 * The Vite preset: the Dynamic Type text-scale PostCSS step and the pre-paint theme script
 * (docs/ARCHITECTURE.md section 5).
 *
 * TODO(step 4): implement together with `glass doctor` and the template app. Until then this
 * throws, so a config cannot silently run without the preset's steps.
 */
export function glass(_options: GlassViteOptions = {}): never {
    throw new Error(
        '@duckbug/glass-config/vite: glass() is not implemented yet (migration step 4)',
    );
}
