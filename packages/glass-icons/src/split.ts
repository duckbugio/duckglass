const ROOT = /^<svg\b([^>]*)>([\s\S]*)<\/svg>$/;
const ATTRIBUTE = /([a-zA-Z:-]+)\s*=\s*"([^"]*)"/g;

/** Splits one `<svg>` element into its root attributes and inner markup. */
export function splitSvg(svg: string): {attrs: Record<string, string>; body: string} {
    const match = ROOT.exec(svg.trim());
    if (!match) throw new Error('splitSvg: not one <svg> element');
    const attrs: Record<string, string> = {};
    for (const [, name, value] of match[1].matchAll(ATTRIBUTE)) {
        if (name !== 'xmlns') attrs[name] = value;
    }
    return {attrs, body: match[2].trim()};
}
