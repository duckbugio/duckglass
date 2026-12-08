import type {TSESTree} from '@typescript-eslint/utils';

import {createRule} from './util.js';

const isIntrinsic = (node: TSESTree.JSXOpeningElement) =>
    node.name.type === 'JSXIdentifier' && /^[a-z]/.test(node.name.name);

/** `style={{'--dg-fill-x': value}}`: the one inline style an app may set, a fill of its own. */
const onlyFills = (value: TSESTree.JSXAttribute['value']) => {
    if (value?.type !== 'JSXExpressionContainer') return false;
    const {expression} = value;
    return (
        expression.type === 'ObjectExpression' &&
        expression.properties.length > 0 &&
        expression.properties.every(
            (property) =>
                property.type === 'Property' &&
                property.key.type === 'Literal' &&
                typeof property.key.value === 'string' &&
                property.key.value.startsWith('--dg-fill-'),
        )
    );
};

/**
 * No `style` on an element in app code: bottom paddings for a bar, radii, z-index and sticky
 * bars written inline are chrome the kit already draws. A `--dg-fill-*` custom property is
 * allowed (an app's own fill colour for a kit component).
 */
export const noInlineStyle = createRule<[], 'style'>({
    name: 'no-inline-style',
    meta: {
        type: 'problem',
        docs: {description: 'Disallow inline styles on elements in app code.'},
        schema: [],
        messages: {
            style: 'No inline style in app code: use the kit component or a stylesheet with tokens (only --dg-fill-* may be set inline).',
        },
    },
    defaultOptions: [],
    create(context) {
        return {
            JSXAttribute(node: TSESTree.JSXAttribute) {
                if (node.name.type !== 'JSXIdentifier' || node.name.name !== 'style') return;
                if (node.parent.type !== 'JSXOpeningElement' || !isIntrinsic(node.parent)) return;
                if (!onlyFills(node.value)) context.report({node, messageId: 'style'});
            },
        };
    },
});
