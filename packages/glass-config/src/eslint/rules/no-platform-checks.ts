import type {TSESLint, TSESTree} from '@typescript-eslint/utils';

import {calleeName, createRule, isGlobal, lastName, propertyName, staticString} from './util.js';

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

/** Names of platform predicates and detectors: isIPad, isIOS, isTauri, detectPlatform. */
const PLATFORM_NAME =
    /^(is|detect|get)(IPad|IPhone|IOS|Ios|IPadOS|Mac|MacOS|MacOs|Android|Windows|Linux|Safari|WebKit|Chrome|Firefox|Tauri|TauriShell|Mobile|MobileDevice|Phone|Tablet|Touch|TouchDevice|Desktop|Native|NativeShell|Platform|Device|Duo|Foldable|OS|Os)$/;

const PLATFORM_MODULES = new Set(['@tauri-apps/plugin-os']);

/** The kit's own modules: what they export is the sanctioned answer, not a platform source. */
const KIT_MODULE = /^@duckbugio\/glass-(ui|shell)(\/|$)/;

/** Media features that tell the device apart: pointer, hover, width and display mode. */
const DEVICE_MEDIA =
    /\(\s*(any-)?(pointer|hover)\b|\b(min-|max-)?(device-)?(width|height|aspect-ratio)\s*:|\borientation\s*:|\bdisplay-mode\s*:/;

/** Window and screen sizes compared against a number: `innerWidth < 768`. */
const SIZE_NAMES = new Set(['innerWidth', 'innerHeight', 'outerWidth', 'outerHeight']);
const COMPARISONS = new Set(['<', '<=', '>', '>=']);

const isNavigator = (node: TSESTree.Node): boolean => isGlobal(node, 'navigator');

const isWindowSize = (node: TSESTree.Node): boolean => {
    if (node.type === 'Identifier') return SIZE_NAMES.has(node.name);
    if (node.type !== 'MemberExpression') return false;
    const name = propertyName(node);
    if (!name) return false;
    if (SIZE_NAMES.has(name)) return isGlobal(node, name);
    // screen.width, window.screen.height
    return (name === 'width' || name === 'height') && isGlobal(node.object, 'screen');
};

const isNumber = (node: TSESTree.Node) => node.type === 'Literal' && typeof node.value === 'number';

type MessageId = 'navigator' | 'name' | 'module' | 'tauri' | 'media' | 'size';

/** Whether `node` names a function the file declares itself (`function isIPad()`, `const isIOS = () => …`). */
const isOwnDetector = (scope: TSESLint.Scope.Scope, node: TSESTree.Identifier): boolean => {
    for (let current: TSESLint.Scope.Scope | null = scope; current; current = current.upper) {
        const variable = current.set.get(node.name);
        if (!variable) continue;
        return variable.defs.some(
            (def) =>
                def.type === 'FunctionName' ||
                (def.type === 'Variable' &&
                    (def.node.init?.type === 'ArrowFunctionExpression' ||
                        def.node.init?.type === 'FunctionExpression')),
        );
    }
    return false;
};

export const noPlatformChecks = createRule<[], MessageId>({
    name: 'no-platform-checks',
    meta: {
        type: 'problem',
        docs: {
            description:
                'Disallow platform sources in app code: navigator facts, Tauri globals, the OS plugin, pointer and width media, window sizes and own platform detectors. One component serves every device; the kit and shell decide the presentation.',
        },
        schema: [],
        messages: {
            navigator:
                'Do not read navigator.{{name}}: pages do not branch on the platform. The kit and shell choose the presentation per device.',
            name: '`{{name}}` is a platform check: pages do not branch on the platform. The kit and shell choose the presentation per device.',
            module: '{{name}} exposes the platform: pages do not branch on it.',
            tauri: '`{{name}}` detects the Tauri shell: pages do not branch on the platform.',
            media: 'matchMedia({{query}}) tells devices apart: the kit and shell choose the presentation per device (useLayoutMedia for layout).',
            size: 'Comparing `{{name}}` with a number is a device check: size content by its container; the shell owns breakpoints.',
        },
    },
    defaultOptions: [],
    create(context) {
        const reportTauri = (node: TSESTree.Node, name: string) => {
            if (name.startsWith('__TAURI'))
                context.report({node, messageId: 'tauri', data: {name}});
        };
        return {
            MemberExpression(node: TSESTree.MemberExpression) {
                const name = propertyName(node);
                if (!name) return;
                if (NAVIGATOR_FACTS.has(name) && isNavigator(node.object))
                    context.report({node, messageId: 'navigator', data: {name}});
                else reportTauri(node.property, name);
            },
            Identifier(node: TSESTree.Identifier) {
                if (node.parent.type !== 'MemberExpression' || node.parent.object === node)
                    reportTauri(node, node.name);
            },
            Literal(node: TSESTree.Literal) {
                // '__TAURI_INTERNALS__' in window
                if (
                    typeof node.value === 'string' &&
                    node.parent.type === 'BinaryExpression' &&
                    node.parent.operator === 'in'
                )
                    reportTauri(node, node.value);
            },
            CallExpression(node: TSESTree.CallExpression) {
                if (calleeName(node) !== 'matchMedia') return;
                const query = staticString(node.arguments[0]);
                if (query && DEVICE_MEDIA.test(query))
                    context.report({node, messageId: 'media', data: {query: `'${query}'`}});
            },
            BinaryExpression(node: TSESTree.BinaryExpression) {
                if (!COMPARISONS.has(node.operator)) return;
                const {left, right} = node;
                const size = [left, right].find(isWindowSize);
                const other = size === left ? right : left;
                if (size && isNumber(other))
                    context.report({node, messageId: 'size', data: {name: lastName(size) ?? ''}});
            },
            ImportDeclaration(node: TSESTree.ImportDeclaration) {
                const source = node.source.value;
                if (PLATFORM_MODULES.has(source)) {
                    context.report({node, messageId: 'module', data: {name: source}});
                    return;
                }
                if (KIT_MODULE.test(source)) return;
                for (const specifier of node.specifiers) {
                    const imported =
                        specifier.type === 'ImportSpecifier' &&
                        specifier.imported.type === 'Identifier'
                            ? specifier.imported.name
                            : specifier.local.name;
                    if (PLATFORM_NAME.test(imported))
                        context.report({
                            node: specifier,
                            messageId: 'name',
                            data: {name: imported},
                        });
                }
            },
            'FunctionDeclaration, VariableDeclarator'(
                node: TSESTree.FunctionDeclaration | TSESTree.VariableDeclarator,
            ) {
                const id = node.id;
                if (id?.type !== 'Identifier' || !PLATFORM_NAME.test(id.name)) return;
                if (isOwnDetector(context.sourceCode.getScope(node), id))
                    context.report({node: id, messageId: 'name', data: {name: id.name}});
            },
        };
    },
});
