import type {TSESTree} from '@typescript-eslint/utils';

import {createRule, staticString} from './util.js';

/** Props and keys whose value a person reads: they come from the dictionaries. */
const TEXT_KEYS = new Set([
    'title',
    'label',
    'placeholder',
    'description',
    'text',
    'aria-label',
    'subtitle',
    'message',
    'caption',
]);
const WORDS = /\p{L}{2,}/u;
/** A dictionary key (`invoices.title`) names text, it is not text. */
const KEY = /^[\w-]+(?:\.[\w-]+)+$/;

const keyName = (key: TSESTree.Node): string | undefined => {
    if (key.type === 'Identifier') return key.name;
    if (key.type === 'Literal' && typeof key.value === 'string') return key.value;
    return undefined;
};

/**
 * Every word on screen comes from `t()`: JSX text and string literals in text props (`title`,
 * `label`, `placeholder`, `description`, `text`, `aria-label`, …) are refused. Punctuation and
 * symbols alone (`·`, `$`) and dictionary keys (`invoices.title`) pass. Tests and mock data are outside the rule (the preset's files).
 */
export const noLiteralStrings = createRule<[], 'text'>({
    name: 'no-literal-strings',
    meta: {
        type: 'problem',
        docs: {description: 'Disallow visible text that does not come from the dictionaries.'},
        schema: [],
        messages: {
            text: 'Visible text "{{text}}" must come from t() and the locales (src/locales).',
        },
    },
    defaultOptions: [],
    create(context) {
        const report = (node: TSESTree.Node, text: string | undefined) => {
            if (text && WORDS.test(text) && !KEY.test(text.trim()))
                context.report({node, messageId: 'text', data: {text: text.trim().slice(0, 40)}});
        };
        const valueText = (value: TSESTree.JSXAttribute['value']) => {
            if (value?.type === 'JSXExpressionContainer')
                return value.expression.type === 'JSXEmptyExpression'
                    ? undefined
                    : staticString(value.expression);
            return staticString(value);
        };
        return {
            JSXText(node: TSESTree.JSXText) {
                report(node, node.value);
            },
            JSXExpressionContainer(node: TSESTree.JSXExpressionContainer) {
                if (node.parent.type === 'JSXElement' || node.parent.type === 'JSXFragment')
                    report(
                        node,
                        node.expression.type === 'JSXEmptyExpression'
                            ? undefined
                            : staticString(node.expression),
                    );
            },
            JSXAttribute(node: TSESTree.JSXAttribute) {
                if (node.name.type === 'JSXIdentifier' && TEXT_KEYS.has(node.name.name))
                    report(node, valueText(node.value));
            },
            Property(node: TSESTree.Property) {
                const name = keyName(node.key);
                if (name && TEXT_KEYS.has(name) && node.value.type !== 'AssignmentPattern')
                    report(node.value, staticString(node.value));
            },
        };
    },
});
