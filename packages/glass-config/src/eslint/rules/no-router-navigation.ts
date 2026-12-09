import type {TSESTree} from '@typescript-eslint/utils';

import {createRule} from './util.js';

/** What moves the person somewhere, with what the kit offers instead. */
const BANNED: Record<string, string> = {
    useNavigate: 'useNavigation().navigate from @duckbugio/glass-ui',
    Link: 'useLinkProps, Button href or a sheet link from the kit',
    NavLink: 'the manifest (sections draw their own navigation)',
    Navigate: 'a route `parent` or useNavigation().navigate',
    redirect: 'manifest.signedOut.redirect or useNavigation().navigate',
};
const ROUTER = /^react-router(?:-dom)?(?:\/|$)/;

/**
 * An app moves only through the kit's navigation, so the shell can keep sheets, layers, Back
 * and modified clicks right. Reading the route (`useParams`, `useLocation`,
 * `useSearchParams`) stays allowed.
 */
export const noRouterNavigation = createRule<[], 'import'>({
    name: 'no-router-navigation',
    meta: {
        type: 'problem',
        docs: {
            description:
                "Disallow react-router's navigation (useNavigate, Link, NavLink, Navigate, redirect) in app code.",
        },
        schema: [],
        messages: {
            import: "Do not navigate with react-router's {{name}}: use {{replacement}}.",
        },
    },
    defaultOptions: [],
    create(context) {
        return {
            ImportDeclaration(node: TSESTree.ImportDeclaration) {
                if (!ROUTER.test(node.source.value)) return;
                for (const specifier of node.specifiers) {
                    if (specifier.type !== 'ImportSpecifier') continue;
                    const {imported} = specifier;
                    const name = imported.type === 'Identifier' ? imported.name : imported.value;
                    const replacement = BANNED[name];
                    if (replacement)
                        context.report({
                            node: specifier,
                            messageId: 'import',
                            data: {name, replacement},
                        });
                }
            },
        };
    },
});
