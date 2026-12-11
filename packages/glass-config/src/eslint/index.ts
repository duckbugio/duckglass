import commentsPlugin from '@eslint-community/eslint-plugin-eslint-comments';
import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import type {TSESLint} from '@typescript-eslint/utils';
import type {Linter} from 'eslint';
import prettierRecommended from 'eslint-plugin-prettier/recommended';
import importPlugin, {createNodeResolver} from 'eslint-plugin-import-x';
import {createTypeScriptImportResolver} from 'eslint-import-resolver-typescript';
import jsdoc from 'eslint-plugin-jsdoc';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import {plugin as glass} from './plugin.js';

type Config = TSESLint.FlatConfig.Config;

export {plugin} from './plugin.js';

const ERROR = 'error';
const WARNING = 'warn';
const OFF = 'off';

const TS_FILES = ['**/*.{ts,tsx,mts,cts}'];
const TEST_FILES = [
    '**/*.test.{js,jsx,ts,tsx}',
    '**/test/**/*.{js,jsx,ts,tsx}',
    '**/__tests__/**/*.{js,jsx,ts,tsx}',
];

/**
 * The strictness DuckBug's frontend had with `@gravity-ui/eslint-config` (base + typescript +
 * prettier) and its own additions, with direct plugins: eslint-plugin-import-x stands in for
 * eslint-plugin-import (ESLint 10) under the same `import/` rule names.
 */
const javascript: Config[] = [
    js.configs.recommended,
    jsdoc.configs['flat/recommended'],
    {
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            globals: {...globals.es2021, ...globals.browser, ...globals['shared-node-browser']},
        },
        linterOptions: {reportUnusedDisableDirectives: ERROR},
        plugins: {import: importPlugin, 'eslint-comments': commentsPlugin},
        settings: {
            'import-x/resolver-next': [createTypeScriptImportResolver(), createNodeResolver()],
        },
        rules: {
            'no-empty': OFF,
            'jsdoc/require-jsdoc': OFF,
            'jsdoc/require-param-description': OFF,
            'jsdoc/require-returns-description': OFF,

            'array-callback-return': ERROR,
            'block-scoped-var': WARNING,
            'consistent-return': WARNING,
            curly: ERROR,
            eqeqeq: [ERROR, 'always'],
            'guard-for-in': ERROR,
            'no-caller': ERROR,
            // `info`, `warn` and `error` are diagnostics an app keeps; `console.log` is a leftover.
            'no-console': [ERROR, {allow: ['info', 'warn', 'error']}],
            'no-div-regex': WARNING,
            'no-eq-null': ERROR,
            'no-eval': ERROR,
            'no-extend-native': ERROR,
            'no-extra-bind': WARNING,
            'no-extra-label': ERROR,
            'no-implicit-coercion': WARNING,
            'no-implicit-globals': WARNING,
            'no-implied-eval': ERROR,
            'no-iterator': ERROR,
            'no-labels': ERROR,
            'no-loop-func': ERROR,
            'no-new': ERROR,
            'no-new-func': ERROR,
            'no-new-wrappers': ERROR,
            'no-octal-escape': ERROR,
            'no-param-reassign': [ERROR, {props: true}],
            'no-proto': ERROR,
            'no-return-assign': [ERROR, 'always'],
            'no-script-url': ERROR,
            'no-self-compare': ERROR,
            'no-sequences': ERROR,
            'no-throw-literal': ERROR,
            'no-unmodified-loop-condition': ERROR,
            'no-unused-expressions': ERROR,
            'no-useless-call': ERROR,
            'no-useless-concat': ERROR,
            'no-void': ERROR,
            'no-with': ERROR,
            radix: ERROR,
            'no-label-var': ERROR,
            'no-shadow': ERROR,
            'no-shadow-restricted-names': ERROR,
            'no-undef-init': ERROR,
            'no-use-before-define': [WARNING, {functions: false}],
            camelcase: [ERROR, {properties: 'never'}],
            'new-cap': ERROR,
            'no-array-constructor': WARNING,
            'no-bitwise': ERROR,
            'no-lonely-if': WARNING,
            'no-negated-condition': WARNING,
            'no-nested-ternary': ERROR,
            'no-object-constructor': WARNING,
            'no-unneeded-ternary': ERROR,
            'sort-imports': [ERROR, {ignoreDeclarationSort: true}],
            'no-useless-constructor': ERROR,
            'no-var': ERROR,
            'prefer-arrow-callback': [WARNING, {allowNamedFunctions: true}],
            'prefer-const': ERROR,
            'prefer-rest-params': ERROR,
            'prefer-spread': ERROR,
            'prefer-template': ERROR,
            'require-atomic-updates': OFF,
            'require-yield': WARNING,
            'preserve-caught-error': [ERROR, {requireCatchParameter: true}],
            'no-useless-assignment': ERROR,
            'no-unassigned-vars': ERROR,
            complexity: [ERROR, {max: 15}],
            'max-depth': [ERROR, {max: 4}],
            'max-lines': [ERROR, {max: 400, skipBlankLines: true, skipComments: true}],
            'max-lines-per-function': [ERROR, {max: 80, skipBlankLines: true, skipComments: true}],

            'import/no-duplicates': [ERROR, {considerQueryString: true}],
            'import/no-extraneous-dependencies': [ERROR, {includeTypes: true}],

            // Rules are not switched off in place: a violation is fixed, not silenced.
            'eslint-comments/no-restricted-disable': [ERROR, '*'],
        },
    },
];

const typescript: Config[] = [
    {
        files: TS_FILES,
        languageOptions: {
            parser: tseslint.parser,
            parserOptions: {projectService: true},
        },
        plugins: {
            '@typescript-eslint': tseslint.plugin,
            stylistic: stylistic,
        },
        rules: {
            strict: OFF,
            'no-undef': OFF,
            'no-dupe-class-members': OFF,
            'jsdoc/require-returns': OFF,
            'jsdoc/require-returns-type': OFF,
            'jsdoc/require-param': OFF,
            'jsdoc/require-param-type': OFF,

            'no-array-constructor': OFF,
            'no-loop-func': OFF,
            'no-redeclare': OFF,
            'no-shadow': OFF,
            'no-unused-expressions': OFF,
            'no-unused-vars': OFF,
            'no-use-before-define': OFF,
            'no-useless-constructor': OFF,
            '@typescript-eslint/no-array-constructor': WARNING,
            '@typescript-eslint/no-loop-func': ERROR,
            '@typescript-eslint/no-redeclare': ERROR,
            '@typescript-eslint/no-shadow': ERROR,
            '@typescript-eslint/no-unused-expressions': ERROR,
            '@typescript-eslint/no-unused-vars': [
                ERROR,
                {argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_'},
            ],
            '@typescript-eslint/no-use-before-define': [WARNING, {functions: false}],
            '@typescript-eslint/no-useless-constructor': ERROR,
            '@typescript-eslint/naming-convention': [
                ERROR,
                {selector: 'typeLike', format: ['PascalCase'], leadingUnderscore: 'forbid'},
            ],
            '@typescript-eslint/member-ordering': [
                ERROR,
                {
                    default: [
                        'public-static-field',
                        'protected-static-field',
                        'private-static-field',
                        'public-static-method',
                        'protected-static-method',
                        'private-static-method',
                        'public-instance-field',
                        'protected-instance-field',
                        'private-instance-field',
                        'constructor',
                        'public-instance-method',
                        'protected-instance-method',
                        'private-instance-method',
                    ],
                },
            ],
            '@typescript-eslint/explicit-member-accessibility': [
                ERROR,
                {accessibility: 'no-public'},
            ],
            '@typescript-eslint/consistent-type-assertions': ERROR,
            '@typescript-eslint/no-explicit-any': ERROR,
            '@typescript-eslint/no-inferrable-types': ERROR,
            '@typescript-eslint/no-namespace': ERROR,
            '@typescript-eslint/no-non-null-assertion': ERROR,
            '@typescript-eslint/parameter-properties': ERROR,
            '@typescript-eslint/triple-slash-reference': ERROR,
            '@typescript-eslint/prefer-namespace-keyword': ERROR,
            '@typescript-eslint/no-unnecessary-type-assertion': ERROR,
            '@typescript-eslint/prefer-nullish-coalescing': ERROR,
            '@typescript-eslint/prefer-optional-chain': ERROR,
            '@typescript-eslint/consistent-type-imports': [
                ERROR,
                {prefer: 'type-imports', fixStyle: 'inline-type-imports'},
            ],
            'no-restricted-syntax': [
                ERROR,
                'WithStatement',
                {
                    selector:
                        'TSTypeAssertion > [type=TSAnyKeyword], TSAsExpression > [type=TSAnyKeyword]',
                    message: "Type assertion to 'any' is not allowed.",
                },
                {
                    selector:
                        'TSTypeAssertion > [type=TSUnknownKeyword], TSAsExpression > [type=TSUnknownKeyword]',
                    message: "Type assertion to 'unknown' is not allowed.",
                },
            ],
            'stylistic/member-delimiter-style': ERROR,
            'stylistic/type-annotation-spacing': [
                ERROR,
                {before: true, after: true, overrides: {colon: {before: false}}},
            ],
        },
    },
];

/**
 * `exhaustive-deps` is not in `base` or `kit`: the kit omits dependencies on purpose in 16 places
 * (effects keyed to a sheet's identity, stable refs passed as props), and `eslint-disable` is
 * banned, so a warning would stay forever. Apps get it as an error (see `appHooks`).
 */
/**
 * Tool configs (`vite.config.ts`, `vitest.config.ts`) lint without type information, so they
 * need not be in a tsconfig. `allowDefaultProject` would do that with types, but typescript-eslint
 * refuses a file that is also in a tsconfig, and apps and the kit include theirs.
 */
const toolConfigs: Config[] = [
    {files: ['**/*.config.{ts,mts,cts}'], ...tseslint.configs.disableTypeChecked},
];

const react: Config[] = [
    {
        files: ['**/*.{jsx,tsx}', '**/use*.{js,ts}'],
        plugins: {'react-hooks': reactHooks},
        rules: {'react-hooks/rules-of-hooks': ERROR},
    },
];

/**
 * Apps: missing effect dependencies are an error, with no inline waiver (eslint-disable is
 * banned): an effect that must not re-run on a value reads it through `useEffectEvent`.
 */
const appHooks: Config = {
    files: ['**/*.{jsx,tsx}', '**/use*.{js,ts}'],
    rules: {'react-hooks/exhaustive-deps': ERROR},
};

const commonjs: Config[] = [
    {
        files: ['**/*.cjs'],
        languageOptions: {sourceType: 'commonjs', globals: {...globals.node}},
    },
];

const scripts: Config[] = [
    {
        files: [
            '**/scripts/**/*.{js,mjs,cjs,ts,mts}',
            '**/codemods/**/*.{js,mjs,cjs}',
            '**/*.config.{js,mjs,cjs,ts,mts}',
        ],
        languageOptions: {globals: {...globals.node}},
        rules: {'no-console': OFF},
    },
];

const tests: Config[] = [
    {
        files: TEST_FILES,
        rules: {'max-lines': OFF, 'max-lines-per-function': OFF, 'no-console': OFF},
    },
];

/** Tests and mock data hold fixture text, not text of the interface. */
const fixtureText: Config = {
    files: [...TEST_FILES, '**/mock/**'],
    rules: {'glass/no-literal-strings': OFF},
};

/** Dictionaries are long flat tables by nature. */
const locales: Config[] = [{files: ['**/locales/**'], rules: {'max-lines': OFF}}];

type GuardLevel = typeof ERROR | typeof OFF;

const guards = (level: GuardLevel): Config => ({
    plugins: {glass: glass},
    rules: {
        'glass/no-raw-controls': level,
        // The kit handles nodes of native sheet documents, where instanceof of this window's
        // classes is false: the guard applies to the kit as well.
        'glass/no-dom-instanceof': ERROR,
        'glass/no-platform-checks': level,
        'glass/no-navigation-handlers': level,
        'glass/no-chrome-styles': level,
        'glass/no-dom-building': level,
        'glass/no-chrome-imports': level,
        'glass/no-kit-classes': level,
        'glass/no-router-navigation': level,
        'glass/no-inline-style': level,
        'glass/no-literal-strings': level,
        'glass/toolbar-children': level,
        'glass/no-kit-classname': level,
        'glass/menu-items-builder': level,
        // Neither apps nor the kit import another UI or icon kit.
        'glass/no-foreign-ui': ERROR,
    },
});

const baseConfigs: Config[] = [
    ...javascript,
    ...typescript,
    ...toolConfigs,
    ...react,
    ...commonjs,
    ...scripts,
    ...tests,
    ...locales,
    prettierRecommended,
];

/** TypeScript, React hooks (rules of hooks), imports and Prettier, without the kit's app guards. */
export const base = baseConfigs as Linter.Config[];

/**
 * For apps: `base` plus every app guard (no raw controls, platform checks, chrome styles, DOM
 * building, chrome imports, kit classes, ...) and `react-hooks/exhaustive-deps` as an error.
 */
export const app = [...baseConfigs, guards(ERROR), fixtureText, appHooks] as Linter.Config[];

/** Libraries a UI kit must not import: it is router-, data- and state-agnostic. */
export const KIT_RESTRICTED_IMPORTS = [
    'react-router',
    'react-router-dom',
    'react-router/*',
    'react-router-dom/*',
    '@tanstack/react-query',
    '@tanstack/react-query/*',
    'effector',
    'effector-*',
    'effector/*',
    'lottie-web',
    'lottie-web/*',
    'bem-cn-lite',
];

const kitImports: Config = {
    rules: {
        'no-restricted-imports': [
            ERROR,
            {
                patterns: [
                    {
                        group: KIT_RESTRICTED_IMPORTS,
                        message:
                            'The kit imports no router, data or state library: take plain props or use NavigationContext.',
                    },
                ],
            },
        ],
    },
};

/**
 * For the kit and libraries that implement chrome: `base` plus the foreign-kit ban, the DOM
 * `instanceof` guard and a ban on router, data and state libraries; the guards against raw
 * controls, platform checks, history and touch handlers and chrome styles are off, since the kit
 * is where those live.
 */
export const kit = [...baseConfigs, guards(OFF), kitImports] as Linter.Config[];

/** What the kit bans, minus the router: the app shell is where routing lives. */
export const SHELL_RESTRICTED_IMPORTS = KIT_RESTRICTED_IMPORTS.filter(
    (name) => !name.startsWith('react-router'),
);

const shellImports: Config = {
    rules: {
        'no-restricted-imports': [
            ERROR,
            {
                patterns: [
                    {
                        group: SHELL_RESTRICTED_IMPORTS,
                        message:
                            'The shell imports no data or state library: the app passes them through the manifest and providers.',
                    },
                ],
            },
        ],
    },
};

/** For the app shell (`@duckbugio/glass-shell`): `kit` with `react-router*` allowed. */
export const shell = [...baseConfigs, guards(OFF), shellImports] as Linter.Config[];

export default app;
