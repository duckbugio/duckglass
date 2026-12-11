import {noChromeImports} from './rules/no-chrome-imports.js';
import {noChromeStyles} from './rules/no-chrome-styles.js';
import {noDomBuilding} from './rules/no-dom-building.js';
import {noDomInstanceof} from './rules/no-dom-instanceof.js';
import {noForeignUi} from './rules/no-foreign-ui.js';
import {noInlineStyle} from './rules/no-inline-style.js';
import {noKitClasses} from './rules/no-kit-classes.js';
import {noLiteralStrings} from './rules/no-literal-strings.js';
import {noNavigationHandlers} from './rules/no-navigation-handlers.js';
import {noPlatformChecks} from './rules/no-platform-checks.js';
import {noRawControls} from './rules/no-raw-controls.js';
import {noRouterNavigation} from './rules/no-router-navigation.js';
import {menuItemsBuilder} from './rules/menu-items-builder.js';
import {noKitClassname} from './rules/no-kit-classname.js';
import {toolbarChildren} from './rules/toolbar-children.js';

/** The kit's app-guard rules, registered as the `glass` plugin. */
export const plugin = {
    meta: {name: '@duckbugio/glass-config/eslint-plugin', version: '0.1.18'},
    rules: {
        'no-raw-controls': noRawControls,
        'no-dom-instanceof': noDomInstanceof,
        'no-platform-checks': noPlatformChecks,
        'no-foreign-ui': noForeignUi,
        'no-navigation-handlers': noNavigationHandlers,
        'no-chrome-styles': noChromeStyles,
        'no-dom-building': noDomBuilding,
        'no-chrome-imports': noChromeImports,
        'no-kit-classes': noKitClasses,
        'no-router-navigation': noRouterNavigation,
        'no-inline-style': noInlineStyle,
        'no-literal-strings': noLiteralStrings,
        'toolbar-children': toolbarChildren,
        'no-kit-classname': noKitClassname,
        'menu-items-builder': menuItemsBuilder,
    },
};

export default plugin;
