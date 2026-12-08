import type {Declaration, Rule as PostcssRule} from 'postcss';
import valueParser from 'postcss-value-parser';

import {defineRule} from './rule.js';

// Guards against an app rebuilding chrome in its stylesheets: its own corner radii, a stack of
// layers over the shell's, and bars lifted by hand-measured offsets ("96 px for the tab bar",
// `--app-header-lift`: docs migrating.md).

const RADIUS = /^border(?:-(?:top|bottom|start|end)-(?:left|right|start|end))?-radius$/i;
const RADIUS_KEYWORDS = new Set(['0', '0px', '50%', 'inherit', 'initial', 'unset']);

/** Corners come from the kit's `--dg-radius-*` scale, so app surfaces match the kit's. */
export const noRawRadius = defineRule(
    'no-raw-radius',
    (word) => `Unexpected radius "${word}": use a --dg-radius-* token (or 0, 50%)`,
    (root, fail) => {
        root.walkDecls(RADIUS, (decl) => {
            for (const node of valueParser(decl.value).nodes) {
                if (node.type === 'space' || node.type === 'div') continue;
                const text = valueParser.stringify(node);
                const token =
                    node.type === 'function' &&
                    node.value === 'var' &&
                    /^--dg-radius-/.test(node.nodes[0]?.value ?? '');
                if (!token && !RADIUS_KEYWORDS.has(text.toLowerCase())) fail(decl, text, text);
            }
        });
    },
);

const OFFSETS =
    /^(?:top|bottom|inset(?:-block(?:-start|-end)?)?|(?:padding|margin)-(?:block(?:-start|-end)?|top|bottom))$/i;
const PLACED = /^(?:sticky|absolute|fixed)$/i;

const placed = (rule: PostcssRule) => {
    let found = false;
    rule.walkDecls('position', (decl) => {
        if (decl.parent === rule && PLACED.test(decl.value.trim())) found = true;
    });
    return found;
};

/**
 * A layer above `z-index: 1` or a placed bar offset by the app's own custom property is chrome:
 * the shell owns the header, the dock and their insets.
 */
export const noChromeOffsets = defineRule(
    'no-chrome-offsets',
    (word) =>
        `Unexpected "${word}": the shell owns the layers and the insets of its bars; place content in the kit's page components`,
    (root, fail) => {
        const own = new Set<string>();
        root.walkDecls(/^--/, (decl) => {
            if (!decl.prop.startsWith('--dg-')) own.add(decl.prop);
        });
        root.walkDecls('z-index', (decl) => {
            const value = Number(decl.value.trim());
            if (Number.isFinite(value) && Math.abs(value) > 1) fail(decl, `z-index: ${decl.value}`);
        });
        root.walkRules((rule) => {
            if (!placed(rule)) return;
            rule.each((child) => {
                if (child.type !== 'decl' || !OFFSETS.test(child.prop)) return;
                const decl: Declaration = child;
                valueParser(decl.value).walk((node) => {
                    if (
                        node.type === 'function' &&
                        node.value === 'var' &&
                        own.has(node.nodes[0]?.value ?? '')
                    )
                        fail(decl, `${decl.prop}: ${decl.value}`, node.nodes[0].value);
                });
            });
        });
    },
);
