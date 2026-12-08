import type {Node as PostcssNode, Root} from 'postcss';
import stylelint, {type PostcssResult, type Rule} from 'stylelint';

const {
    createPlugin,
    utils: {report, ruleMessages, validateOptions},
} = stylelint;

const URL = 'https://github.com/duckbugio/duckglass/tree/main/packages/glass-config#stylelint';

export type Reporter = (node: PostcssNode, message: string, word?: string) => void;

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
        check(root, (node, text, word) =>
            report({result, ruleName, node, message: messages.rejected(text), word}),
        );
    };
    rule.ruleName = ruleName;
    rule.messages = messages;
    rule.meta = {url: `${URL}-${name}`};
    return createPlugin(ruleName, rule);
}
