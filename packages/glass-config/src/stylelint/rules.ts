import type {AtRule, Declaration, Node as PostcssNode} from 'postcss';
import valueParser, {type Node as ValueNode} from 'postcss-value-parser';

import {defineRule} from './rule.js';

const HEX = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const COLOR_FUNCTIONS = new Set([
    'rgb',
    'rgba',
    'hsl',
    'hsla',
    'hwb',
    'lab',
    'lch',
    'oklab',
    'oklch',
    'color',
]);
const MATH_FUNCTIONS = new Set(['calc', '-webkit-calc', 'min', 'max', 'clamp']);
const VIEWPORT_UNIT = /^(d|s|l)?(vw|vh|vi|vb|vmin|vmax)$/i;
const SAFE_AREA = /(env|constant)\(\s*safe-area-inset/i;
const FONT_SIZE_KEYWORDS = new Set([
    'xx-small',
    'x-small',
    'small',
    'medium',
    'large',
    'x-large',
    'xx-large',
    'xxx-large',
    'smaller',
    'larger',
    'math',
]);

const walkValue = (value: string, visit: (node: ValueNode, inMath: boolean) => void) => {
    const walk = (nodes: ValueNode[], inMath: boolean) => {
        for (const node of nodes) {
            visit(node, inMath);
            if (node.type === 'function')
                walk(node.nodes, inMath || MATH_FUNCTIONS.has(node.value.toLowerCase()));
        }
    };
    walk(valueParser(value).nodes, false);
};

/** No hex, rgb(), hsl() or other literal colours: colours come from `--dg-*` tokens. */
export const noRawColors = defineRule(
    'no-raw-colors',
    (word) =>
        `Unexpected colour "${word}": use a --dg-* token (an app adds fills from --dg-fill-*)`,
    (root, fail) => {
        root.walkDecls((decl) => {
            walkValue(decl.value, (node) => {
                if (node.type === 'word' && HEX.test(node.value))
                    fail(decl, node.value, node.value);
                if (node.type === 'function' && COLOR_FUNCTIONS.has(node.value.toLowerCase()))
                    fail(decl, `${node.value}()`, node.value);
            });
        });
    },
);

/** No `env(safe-area-inset-*)`: safe areas belong to the shell. */
export const noSafeAreaEnv = defineRule(
    'no-safe-area-env',
    (word) => `Unexpected "${word}": safe areas belong to the shell, page content never reads them`,
    (root, fail) => {
        root.walk((node: PostcssNode) => {
            let text = '';
            if (node.type === 'decl') text = (node as Declaration).value;
            else if (node.type === 'atrule') text = (node as AtRule).params;
            const match = SAFE_AREA.exec(text);
            if (match) fail(node, 'env(safe-area-inset-*)', match[0]);
        });
    },
);

/** No `100vw` and no viewport units inside calc(), min(), max() or clamp(). */
export const noViewportArithmetic = defineRule(
    'no-viewport-arithmetic',
    (word) =>
        `Unexpected "${word}": viewport arithmetic belongs to the shell; size content by its container`,
    (root, fail) => {
        root.walkDecls((decl) => {
            walkValue(decl.value, (node, inMath) => {
                if (node.type !== 'word') return;
                const unit = valueParser.unit(node.value);
                if (!unit || !VIEWPORT_UNIT.test(unit.unit)) return;
                const fullWidth = Number(unit.number) === 100 && /vw$/i.test(unit.unit);
                if (inMath || fullWidth) fail(decl, node.value, node.value);
            });
        });
    },
);

/** No `position: fixed`: the shell and the kit's overlays place fixed layers. */
export const noPositionFixed = defineRule(
    'no-position-fixed',
    () => 'Unexpected "position: fixed": the shell and the kit overlays own fixed layers',
    (root, fail) => {
        root.walkDecls(/^position$/i, (decl) => {
            if (decl.value.trim().toLowerCase() === 'fixed') fail(decl, 'position: fixed', 'fixed');
        });
    },
);

const HOVER_MEDIA = /\(\s*hover\s*:\s*hover\s*\)/i;

const insideHoverMedia = (node: PostcssNode): boolean => {
    for (let parent = node.parent; parent; parent = parent.parent) {
        if (parent.type === 'atrule') {
            const atRule = parent as AtRule;
            if (atRule.name.toLowerCase() === 'media' && HOVER_MEDIA.test(atRule.params))
                return true;
        }
    }
    return false;
};

/** `:hover` only inside `@media (hover: hover)`, so touch screens keep no sticky hover. */
export const hoverInHoverMedia = defineRule(
    'hover-in-hover-media',
    () =>
        'Unexpected ":hover" outside "@media (hover: hover)": touch screens would keep it after a tap',
    (root, fail) => {
        root.walkRules((rule) => {
            if (/:hover\b/.test(rule.selector) && !insideHoverMedia(rule))
                fail(rule, ':hover', ':hover');
        });
    },
);

/** Font sizes in plain `px` or `--dg-type-*` tokens, which Dynamic Type scales. */
export const fontSizeUnits = defineRule(
    'font-size-units',
    (word) =>
        `Unexpected font size "${word}": use px or a --dg-type-* token, which Dynamic Type scales`,
    (root, fail) => {
        root.walkDecls(/^font-size$/i, (decl) => {
            walkValue(decl.value, (node) => {
                if (node.type !== 'word') return;
                if (FONT_SIZE_KEYWORDS.has(node.value.toLowerCase())) {
                    fail(decl, node.value, node.value);
                    return;
                }
                const unit = valueParser.unit(node.value);
                if (
                    unit &&
                    unit.unit &&
                    unit.unit.toLowerCase() !== 'px' &&
                    Number(unit.number) !== 0
                )
                    fail(decl, node.value, node.value);
            });
        });
    },
);

export const rules = [
    noRawColors,
    noSafeAreaEnv,
    noViewportArithmetic,
    noPositionFixed,
    hoverInHoverMedia,
    fontSizeUnits,
];
