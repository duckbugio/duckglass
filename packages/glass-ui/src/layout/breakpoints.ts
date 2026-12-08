/** Must match with `$app-layout-mobile-max-width` in `src/styles/variables.scss`. */
export const COMPACT_MAX_WIDTH_PX = 768;

/** Must match with `$app-layout-phone-max-width` in `src/styles/variables.scss`. */
export const PHONE_MAX_WIDTH_PX = 480;

export function getCompactMediaQuery(): string {
    return `(max-width: ${COMPACT_MAX_WIDTH_PX}px)`;
}
