import {expect, it} from 'vitest';
import {isElement, isHTMLElement, isHTMLTag, isNode, isSvg} from './guards';

it('recognizes nodes of another document, where instanceof fails', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const other = frame.contentDocument;
    if (!other) throw new Error('No frame document');
    const input = other.createElement('input');
    const path = other.createElementNS('http://www.w3.org/2000/svg', 'path');
    expect(isNode(other.createTextNode('text'))).toBe(true);
    expect(isElement(input)).toBe(true);
    expect(isHTMLTag(input, 'input')).toBe(true);
    expect(isHTMLTag(input, 'button')).toBe(false);
    expect(isElement(path)).toBe(true);
    expect(isHTMLElement(path)).toBe(false);
    expect(isSvg(other.createElementNS('http://www.w3.org/2000/svg', 'svg'))).toBe(true);
    expect(isSvg(path)).toBe(false);
    expect(isElement(window)).toBe(false);
    expect(isNode(null)).toBe(false);
    frame.remove();
});
