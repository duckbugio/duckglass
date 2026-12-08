import type {TSESTree} from '@typescript-eslint/utils';

import {createRule, isStyleObject, propertyName, staticString} from './util.js';

const SAFE_AREA = /env\(\s*safe-area-inset/;
const VIEWPORT_MATH = /(calc|min|max|clamp)\([^)]*\d(vw|vh|dvh|svh|lvh|dvw|svw|lvw)\b/;
const FULL_VIEWPORT = /(?<![\w.])100(d|s|l)?v[hw]\b/;
const SHELL_TOKEN = /--dg-(safe|nav|native)-[\w-]*/;
const POSITION_FIXED = /position\s*:\s*fixed/;
/** An inline `style="…"` attribute in an HTML string. */
const STYLE_ATTRIBUTE_FIXED = /\bstyle\s*=\s*["'`][^"'`]*position\s*:\s*fixed/;
const COLOR_PROPERTY = /(color$|^background|^fill$|^stroke$|^border|^outline|shadow$)/i;
const RAW_COLOR = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;

type MessageId = 'safeArea' | 'viewport' | 'token' | 'fixed' | 'color' | 'imperative';

const keyName = (node: TSESTree.Property['key']) =>
    node.type === 'Identifier' ? node.name : staticString(node);

export const noChromeStyles = createRule<[], MessageId>({
    name: 'no-chrome-styles',
    meta: {
        type: 'problem',
        docs: {
            description:
                'Disallow inline styles that place chrome: safe-area insets, viewport sizes, shell tokens, fixed positioning, raw colours and imperative style writes.',
        },
        schema: [],
        messages: {
            safeArea: 'Safe-area insets belong to the shell; page content never reads them.',
            viewport:
                'Viewport sizes and viewport-unit arithmetic belong to the shell; size content by its container.',
            token: '`{{name}}` is a shell measurement: page content never reads it, the shell already placed the page.',
            fixed: '`position: fixed` belongs to the shell and overlays; pages register chrome instead.',
            color: 'Raw colour `{{value}}`: use a --dg-* token (an app adds fills from --dg-fill-*).',
            imperative:
                '`{{name}}` writes styles imperatively: put them in the stylesheet, where the style guards apply.',
        },
    },
    defaultOptions: [],
    create(context) {
        /** Checks that hold for any string: these spellings are CSS and nothing else. */
        const checkText = (node: TSESTree.Node, text: string | undefined) => {
            if (!text) return;
            const token = SHELL_TOKEN.exec(text);
            if (SAFE_AREA.test(text)) context.report({node, messageId: 'safeArea'});
            else if (VIEWPORT_MATH.test(text) || FULL_VIEWPORT.test(text))
                context.report({node, messageId: 'viewport'});
            else if (token) context.report({node, messageId: 'token', data: {name: token[0]}});
            else if (STYLE_ATTRIBUTE_FIXED.test(text)) context.report({node, messageId: 'fixed'});
        };
        /** A declaration `property: value` of an inline style object or a `.style` write. */
        const checkDeclaration = (node: TSESTree.Node, property: string, value?: string) => {
            if (value === undefined) return;
            if (property === 'position' && value.trim() === 'fixed')
                context.report({node, messageId: 'fixed'});
            else if (COLOR_PROPERTY.test(property)) {
                const color = RAW_COLOR.exec(value);
                if (color) context.report({node, messageId: 'color', data: {value: color[0]}});
            }
        };
        return {
            Literal: (node: TSESTree.Literal) => checkText(node, staticString(node)),
            TemplateElement: (node: TSESTree.TemplateElement) =>
                checkText(node, node.value.cooked ?? undefined),
            Property(node: TSESTree.Property) {
                const key = keyName(node.key);
                if (key) checkDeclaration(node, key, staticString(node.value));
            },
            AssignmentExpression(node: TSESTree.AssignmentExpression) {
                const {left} = node;
                if (left.type !== 'MemberExpression') return;
                const name = propertyName(left);
                if (!name) return;
                if (name === 'cssText' && isStyleObject(left.object)) {
                    context.report({node, messageId: 'imperative', data: {name: 'style.cssText'}});
                    const text = staticString(node.right);
                    if (text && POSITION_FIXED.test(text))
                        context.report({node, messageId: 'fixed'});
                } else if (isStyleObject(left.object)) {
                    checkDeclaration(node, name, staticString(node.right));
                }
            },
            CallExpression(node: TSESTree.CallExpression) {
                const {callee} = node;
                if (callee.type !== 'MemberExpression' || propertyName(callee) !== 'setProperty')
                    return;
                const property = staticString(node.arguments[0]);
                if (!isStyleObject(callee.object) && !property?.startsWith('--')) return;
                context.report({node, messageId: 'imperative', data: {name: 'style.setProperty'}});
            },
        };
    },
});
