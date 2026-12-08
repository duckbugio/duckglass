import {splitSvg} from './split.js';
import type {GlassIcon} from './types.js';

const SVG = /^<svg\b[^>]*\bviewBox="0 0 24 24"[^>]*>[\s\S]*<\/svg>$/;
const UNSAFE = /<script\b|<foreignObject\b|\son[a-z]+\s*=|javascript:/i;
const SYMBOL = /^([a-z0-9]+(\.[a-z0-9]+)*)?$/;

/**
 * An app's own icon. The artwork is a complete `<svg viewBox="0 0 24 24">` drawn with
 * `currentColor`; `symbol` is the SF Symbol for native surfaces (`''` for none).
 */
export function defineIcon<Name extends string>(icon: {
    name: Name;
    svg: string;
    symbol: string;
}): GlassIcon<Name> {
    const svg = icon.svg.trim();
    if (!icon.name) throw new Error('defineIcon: name is empty');
    if (!SVG.test(svg))
        throw new Error(
            `defineIcon(${icon.name}): svg must be one <svg viewBox="0 0 24 24"> element`,
        );
    if (UNSAFE.test(svg)) throw new Error(`defineIcon(${icon.name}): svg must not contain scripts`);
    if (!SYMBOL.test(icon.symbol))
        throw new Error(`defineIcon(${icon.name}): "${icon.symbol}" is not an SF Symbol name`);
    const {attrs, body} = splitSvg(svg);
    return Object.freeze({
        name: icon.name,
        svg,
        attrs: Object.freeze(attrs),
        body,
        symbol: icon.symbol,
    });
}
