import type {TSESTree} from '@typescript-eslint/utils';

import {createRule, isReference, propertyName} from './util.js';

const NAVIGATOR_FACTS = new Set([
    'userAgent',
    'userAgentData',
    'platform',
    'vendor',
    'appVersion',
    'oscpu',
    'maxTouchPoints',
    'standalone',
]);

/** Names of platform predicates and detectors: isIPad, isIOS, isTauriShell, detectPlatform. */
const PLATFORM_NAME =
    /^(is|detect|get)(IPad|IPhone|IOS|Ios|IPadOS|Mac|MacOS|MacOs|Android|Windows|Linux|Safari|WebKit|Chrome|Firefox|Tauri|TauriShell|Mobile|MobileDevice|Phone|Tablet|Touch|TouchDevice|Desktop|Native|NativeShell|Platform|Device|Duo|Foldable|OS|Os)$/;

const PLATFORM_MODULES = new Set(['@tauri-apps/plugin-os']);

const isNavigator = (node: TSESTree.Node): boolean =>
    (node.type === 'Identifier' && node.name === 'navigator') ||
    (node.type === 'MemberExpression' &&
        propertyName(node) === 'navigator' &&
        node.object.type === 'Identifier' &&
        ['window', 'globalThis', 'self'].includes(node.object.name));

export const noPlatformChecks = createRule<[], 'navigator' | 'name' | 'module'>({
    name: 'no-platform-checks',
    meta: {
        type: 'problem',
        docs: {
            description:
                'Disallow platform checks in app code: one component serves every device, and the kit and shell decide the presentation.',
        },
        schema: [],
        messages: {
            navigator:
                'Do not read navigator.{{name}}: pages do not branch on the platform. The kit and shell choose the presentation per device.',
            name: '`{{name}}` is a platform check: pages do not branch on the platform. The kit and shell choose the presentation per device.',
            module: '{{name}} exposes the platform: pages do not branch on it.',
        },
    },
    defaultOptions: [],
    create(context) {
        return {
            MemberExpression(node: TSESTree.MemberExpression) {
                const name = propertyName(node);
                if (!name) return;
                if (NAVIGATOR_FACTS.has(name) && isNavigator(node.object)) {
                    context.report({node, messageId: 'navigator', data: {name}});
                } else if (PLATFORM_NAME.test(name)) {
                    context.report({node: node.property, messageId: 'name', data: {name}});
                }
            },
            Identifier(node: TSESTree.Identifier) {
                if (!PLATFORM_NAME.test(node.name) || !isReference(node)) return;
                if (node.parent.type === 'ImportSpecifier' && node.parent.local !== node) return;
                context.report({node, messageId: 'name', data: {name: node.name}});
            },
            ImportDeclaration(node: TSESTree.ImportDeclaration) {
                if (PLATFORM_MODULES.has(node.source.value))
                    context.report({node, messageId: 'module', data: {name: node.source.value}});
            },
        };
    },
});
