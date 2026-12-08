import postcssHtml from 'postcss-html';
import postcssScss from 'postcss-scss';
import type {Config} from 'stylelint';
import stylelintPrettier from 'stylelint-prettier';
import stylelintScss from 'stylelint-scss';

import glassRules from './plugin.js';

/**
 * The rules DuckBug's frontend had with `@gravity-ui/stylelint-config` 5 and its prettier
 * preset, on Stylelint 18, plus its own additions.
 */
export const base: Config = {
    plugins: [...stylelintScss, stylelintPrettier, ...glassRules],
    customSyntax: postcssScss,
    rules: {
        'color-no-invalid-hex': true,
        'font-family-no-duplicate-names': true,
        'function-calc-no-unspaced-operator': true,
        'function-linear-gradient-no-nonstandard-direction': true,
        'string-no-newline': true,
        'unit-no-unknown': true,
        'shorthand-property-no-redundant-values': true,
        'property-no-unknown': true,
        'declaration-block-no-duplicate-properties': true,
        'declaration-block-no-redundant-longhand-properties': true,
        'declaration-block-no-shorthand-property-overrides': true,
        'selector-pseudo-class-no-unknown': [true, {ignorePseudoClasses: ['global']}],
        'selector-pseudo-element-no-unknown': true,
        'selector-type-no-unknown': true,
        'media-feature-name-no-unknown': true,
        'no-unknown-animations': true,

        'color-named': 'never',
        'value-no-vendor-prefix': true,
        'property-no-vendor-prefix': true,
        'declaration-no-important': true,
        'selector-max-id': 1,
        'selector-max-universal': 1,
        'selector-no-vendor-prefix': true,
        'media-feature-name-no-vendor-prefix': true,
        'at-rule-no-vendor-prefix': true,
        'at-rule-no-unknown': null,
        'value-keyword-case': ['lower', {camelCaseSvgKeywords: true}],
        'selector-type-case': 'lower',
        'rule-empty-line-before': ['always', {ignore: ['inside-block']}],
        'at-rule-empty-line-before': [
            'always',
            {except: ['blockless-after-same-name-blockless'], ignore: ['inside-block']},
        ],
        'scss/at-rule-no-unknown': true,

        // One-pixel solid rules are the `divider` mixin's job, so every separator looks alike.
        'declaration-property-value-disallowed-list': {
            '/^border-(top|bottom|block-start|block-end)$/': ['/^1px\\s+solid\\s+(?!transparent)/'],
        },

        'prettier/prettier': true,
    },
    overrides: [
        {
            // <style> blocks and style attributes of HTML pages get the same guards; Prettier
            // formats HTML as a whole, not its style fragments.
            files: ['**/*.html'],
            customSyntax: postcssHtml,
            rules: {'prettier/prettier': null},
        },
    ],
};
