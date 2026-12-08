import type {TSESTree} from '@typescript-eslint/utils';

import {createRule, staticString} from './util.js';

const SAFE_AREA = /env\(\s*safe-area-inset/;
const VIEWPORT_MATH = /(calc|min|max|clamp)\([^)]*\d(vw|vh|dvh|svh|lvh|dvw|svw|lvw)\b/;
const POSITION_FIXED = /position\s*:\s*fixed/;

export const noChromeStyles = createRule<[], 'safeArea' | 'viewport' | 'fixed'>({
    name: 'no-chrome-styles',
    meta: {
        type: 'problem',
        docs: {
            description:
                'Disallow inline styles that place chrome: safe-area insets, viewport arithmetic and fixed positioning belong to the shell.',
        },
        schema: [],
        messages: {
            safeArea: 'Safe-area insets belong to the shell; page content never reads them.',
            viewport:
                'Viewport-unit arithmetic belongs to the shell; size content by its container.',
            fixed: '`position: fixed` belongs to the shell and overlays; pages register chrome instead.',
        },
    },
    defaultOptions: [],
    create(context) {
        const checkText = (node: TSESTree.Node, text: string | undefined) => {
            if (!text) return;
            if (SAFE_AREA.test(text)) context.report({node, messageId: 'safeArea'});
            else if (VIEWPORT_MATH.test(text)) context.report({node, messageId: 'viewport'});
            else if (POSITION_FIXED.test(text)) context.report({node, messageId: 'fixed'});
        };
        return {
            Literal: (node: TSESTree.Literal) => checkText(node, staticString(node)),
            TemplateElement: (node: TSESTree.TemplateElement) =>
                checkText(node, node.value.cooked ?? undefined),
            Property(node: TSESTree.Property) {
                const key = node.key.type === 'Identifier' ? node.key.name : staticString(node.key);
                if (key === 'position' && staticString(node.value) === 'fixed')
                    context.report({node, messageId: 'fixed'});
            },
        };
    },
});
