/**
 * A native sheet renders React into another document, whose nodes are not instances of this
 * window's classes. These guards look at the node itself, so they hold in every document.
 */
const nodeType = (value: unknown): number | undefined =>
    typeof value === 'object' && value !== null && 'nodeType' in value
        ? (value as Node).nodeType
        : undefined;

export const isNode = (value: unknown): value is Node => nodeType(value) !== undefined;

export const isElement = (value: unknown): value is Element => nodeType(value) === 1;

export const isHTMLElement = (value: unknown): value is HTMLElement =>
    isElement(value) && value.namespaceURI === 'http://www.w3.org/1999/xhtml';

export const isHTMLTag = <K extends keyof HTMLElementTagNameMap>(
    value: unknown,
    tag: K,
): value is HTMLElementTagNameMap[K] => isHTMLElement(value) && value.localName === tag;

export const isSvg = (value: unknown): value is SVGSVGElement =>
    isElement(value) &&
    value.namespaceURI === 'http://www.w3.org/2000/svg' &&
    value.localName === 'svg';
