import type {Declaration, Node as PostcssNode, Root} from 'postcss';
import stylelint, {type PostcssResult, type Rule} from 'stylelint';

const {
    createPlugin,
    utils: {report, ruleMessages, validateOptions},
} = stylelint;

const URL = 'https://github.com/duckbugio/duckglass/tree/main/packages/glass-config#stylelint';

/** Where a part of a declaration's value is: a word, or its exact span in the declaration. */
export type Where = string | {index: number; endIndex: number};

export type Reporter = (node: PostcssNode, message: string, where?: Where) => void;

/**
 * The span of a value-parser node in its declaration. A word alone would point at its first
 * occurrence: every `rgb()` of a multi-line gradient at the first one.
 */
export function valueSpan(
    decl: Declaration,
    node: {value: string; sourceIndex: number; sourceEndIndex: number},
): Where {
    // PostCSS keeps a value with comments in `raws.value.raw` and strips them from `decl.value`:
    // offsets into the stripped value would land beside the word. There, the word it is.
    const raw = (decl.raws as {value?: {raw: string}}).value?.raw;
    if (raw !== undefined && raw !== decl.value) return node.value;
    const before = (decl.raws as {before?: string}).before ?? '';
    // The `*color` hack: PostCSS moves the star into `raws.before`, out of `prop`.
    const hack = /[*_]$/.test(before) ? 1 : 0;
    const start = hack + decl.prop.length + (decl.raws.between?.length ?? 1);
    return {index: start + node.sourceIndex, endIndex: start + node.sourceEndIndex};
}

/**
 * A boolean stylelint rule `glass/<name>`: `check` walks the root and reports through `fail`.
 * `message` renders a rejected word.
 */
export function defineRule(
    name: string,
    message: (word: string) => string,
    check: (root: Root, fail: Reporter) => void,
) {
    const ruleName = `glass/${name}`;
    const messages = ruleMessages(ruleName, {rejected: message});
    const rule: Rule = (primary) => (root, result: PostcssResult) => {
        if (!validateOptions(result, ruleName, {actual: primary, possible: [true]})) return;
        check(root, (node, text, where) =>
            report({
                result,
                ruleName,
                node,
                message: messages.rejected(text),
                ...(typeof where === 'object' ? where : {word: where}),
            }),
        );
    };
    rule.ruleName = ruleName;
    rule.messages = messages;
    rule.meta = {url: `${URL}-${name}`};
    return createPlugin(ruleName, rule);
}
