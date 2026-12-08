import {readFileSync} from 'node:fs';
import {expect, it} from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8');

it("puts the web toolbar's chips in a frosted bar with a hairline", () => {
    const edge = read('src/styles/_scrollEdge.scss');
    const mixin = edge.slice(edge.indexOf('@mixin toolbar-bar'));
    expect(mixin).toMatch(/box-shadow: inset 0 -1px 0 var\(--dg-divider-color\)/);
    expect(mixin).toMatch(/backdrop-filter: blur\(20px\)/);
    expect(mixin).toMatch(/mask-image: none/);
    const frame = read('src/page/PageFrame.scss');
    // Web only: the native shells keep their own glass header.
    expect(frame).toMatch(
        /html:not\(\.dg-native-shell_apple\)\s+\.dg-rail-layout--toolbar-overlay:not\(\[data-own-title-bar\]\)[\s\S]*?@include scrollEdge\.toolbar-bar/,
    );
});

it('shows the toolbar bar only once content scrolls under it, fading in 200 ms', () => {
    const edge = read('src/styles/_scrollEdge.scss');
    const mixin = edge.slice(
        edge.indexOf('@mixin toolbar-bar {'),
        edge.indexOf('@mixin toolbar-bar-under'),
    );
    // At the top: not there (no background, no hairline), and its box never changes.
    expect(mixin).toMatch(/opacity: 0;/);
    expect(mixin).toMatch(/transition: opacity 0\.2s ease/);
    expect(mixin).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*?transition: none/);
    expect(edge.slice(edge.indexOf('@mixin toolbar-bar-under'))).toMatch(/opacity: 1/);
    const frame = read('src/page/PageFrame.scss');
    expect(frame).toMatch(
        /__main:has\(\.dg-scroll-area--fade-top\)::before \{\s*@include scrollEdge\.toolbar-bar-under/,
    );
});
