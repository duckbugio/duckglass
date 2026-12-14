import type {AtRule, Declaration, Node as PostcssNode, Root} from 'postcss';
import valueParser, {type Node as ValueNode} from 'postcss-value-parser';

import {noChromeOffsets, noRawRadius, noSpacingOnly} from './chromeRules.js';
import {defineRule, valueSpan} from './rule.js';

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
            // url(#fade) names a fragment, not a colour.
            if (node.type === 'function' && node.value.toLowerCase() !== 'url')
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
                    fail(decl, node.value, valueSpan(decl, node));
                if (node.type === 'function' && COLOR_FUNCTIONS.has(node.value.toLowerCase()))
                    fail(decl, `${node.value}()`, valueSpan(decl, node));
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

/** No full-viewport sizes (`100vw`, `100dvh`, …) and no viewport units inside calc(), min(), max() or clamp(). */
export const noViewportArithmetic = defineRule(
    'no-viewport-arithmetic',
    (word) =>
        `Unexpected "${word}": viewport sizes and arithmetic belong to the shell; size content by its container`,
    (root, fail) => {
        root.walkDecls((decl) => {
            walkValue(decl.value, (node, inMath) => {
                if (node.type !== 'word') return;
                const unit = valueParser.unit(node.value);
                if (!unit || !VIEWPORT_UNIT.test(unit.unit)) return;
                const full = Number(unit.number) === 100 && /^(d|s|l)?v[hw]$/i.test(unit.unit);
                if (inMath || full) fail(decl, node.value, valueSpan(decl, node));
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

const badFontSize = (node: ValueNode): boolean => {
    if (node.type !== 'word') return false;
    if (FONT_SIZE_KEYWORDS.has(node.value.toLowerCase())) return true;
    const unit = valueParser.unit(node.value);
    return Boolean(
        unit && unit.unit && unit.unit.toLowerCase() !== 'px' && Number(unit.number) !== 0,
    );
};

/** The size in a `font` shorthand: the top-level word before `/` or before the family. */
const shorthandSizes = (value: string): ValueNode[] => {
    const nodes = valueParser(value).nodes.filter((node) => node.type !== 'space');
    const sizes: ValueNode[] = [];
    nodes.forEach((node, index) => {
        if (node.type !== 'word') return;
        const previous = nodes[index - 1];
        // The word after `/` is the line height, which may be unitless or in em.
        if (previous?.type === 'div' && previous.value === '/') return;
        const unit = valueParser.unit(node.value);
        if ((unit && unit.unit) || FONT_SIZE_KEYWORDS.has(node.value.toLowerCase()))
            sizes.push(node);
    });
    return sizes;
};

/** Font sizes in plain `px` or `--dg-type-*` tokens, which Dynamic Type scales; `font:` too. */
export const fontSizeUnits = defineRule(
    'font-size-units',
    (word) =>
        `Unexpected font size "${word}": use px or a --dg-type-* token, which Dynamic Type scales`,
    (root, fail) => {
        root.walkDecls(/^font(-size)?$/i, (decl) => {
            if (decl.prop.toLowerCase() === 'font') {
                for (const node of shorthandSizes(decl.value))
                    if (badFontSize(node)) fail(decl, node.value, valueSpan(decl, node));
                return;
            }
            walkValue(decl.value, (node) => {
                if (badFontSize(node)) fail(decl, node.value, valueSpan(decl, node));
            });
        });
    },
);

/** Classes of the kit (`.dg-*`), of Gravity UI (`.g-*`) and of DuckBug's former kit (`.db-*`). */
const KIT_CLASS_SELECTOR = /\.(?:g|dg|db)-[a-z][\w-]*/i;
const KIT_CLASS_ATTRIBUTE = /\bclass(?:Name)?\s*=\s*["']([^"']*)["']/gi;
const KIT_CLASS_NAME = /(?<![\w-])(?:g|dg|db)-[a-z][\w-]*/i;
const checkedDocuments = new WeakSet<object>();

/**
 * No selectors on kit or Gravity classes: an app styles its own classes and lets kit components
 * style themselves. In HTML (postcss-html), `class` attributes of the page are checked as well.
 */
export const noKitSelectors = defineRule(
    'no-kit-selectors',
    (word) =>
        `Unexpected kit class "${word}": style your own classes; kit components style themselves`,
    (root, fail) => {
        root.walkRules((rule) => {
            const match = KIT_CLASS_SELECTOR.exec(rule.selector);
            if (match) fail(rule, match[0], match[0]);
        });
        const {document} = root as Root & {document?: PostcssNode};
        const html = document?.source?.input.css;
        if (!document || !html || checkedDocuments.has(document)) return;
        checkedDocuments.add(document);
        for (const [, classes] of html.matchAll(KIT_CLASS_ATTRIBUTE)) {
            const match = KIT_CLASS_NAME.exec(classes ?? '');
            if (match) fail(root, match[0]);
        }
    },
);

const FOREIGN_TOKEN = /^--(g|db)-/i;
const SHELL_TOKEN = /^--dg-(safe|nav|native)-/i;
const BRAND_TOKENS = new Set(['--dg-accent', '--dg-accent-dark']);

const tokenMessage = (name: string, declared: boolean): string | undefined => {
    if (FOREIGN_TOKEN.test(name))
        return `Unexpected "${name}": a Gravity UI or former DuckBug token; use the --dg-* token that replaced it`;
    if (!declared && SHELL_TOKEN.test(name))
        return `Unexpected "${name}": a shell measurement; page content never reads it, the shell already placed the page`;
    if (declared && /^--dg-/i.test(name) && !BRAND_TOKENS.has(name.toLowerCase()))
        return `Unexpected "${name}": an app sets only --dg-accent and --dg-accent-dark in CSS; give its own value for another kit token in theme.json "tokens"`;
    return undefined;
};

/**
 * Custom properties of the kit: no Gravity (`--g-*`) or former DuckBug (`--db-*`) tokens, no reads
 * of shell measurements (`--dg-safe-*`, `--dg-nav-*`, `--dg-native-*`), and no declarations of
 * `--dg-*` other than the brand input `--dg-accent[-dark]`: other token values go in the theme's
 * `tokens`, which the kit validates and applies before the first paint.
 */
export const noKitTokens = defineRule(
    'no-kit-tokens',
    (message) => message,
    (root, fail) => {
        root.walkDecls((decl) => {
            const declared = decl.prop.startsWith('--') ? tokenMessage(decl.prop, true) : undefined;
            if (declared) fail(decl, declared, decl.prop);
            walkValue(decl.value, (node) => {
                if (node.type !== 'word' || !node.value.startsWith('--')) return;
                const message = tokenMessage(node.value, false);
                if (message) fail(decl, message, valueSpan(decl, node));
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
    noKitSelectors,
    noKitTokens,
    noRawRadius,
    noChromeOffsets,
    noSpacingOnly,
];
