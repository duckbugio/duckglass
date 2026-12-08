/**
 * One icon, by meaning or by drawing: 24 px artwork on the kit's grid and stroke, plus the SF
 * Symbol a native surface draws when it cannot take the artwork.
 */
export type GlassIcon<Name extends string = string> = {
    readonly name: Name;
    /** A complete `<svg>` element, `viewBox="0 0 24 24"`, stroked with `currentColor`. */
    readonly svg: string;
    /** SF Symbol name (`gearshape`), or `''` when the system has no fitting symbol. */
    readonly symbol: string;
};
