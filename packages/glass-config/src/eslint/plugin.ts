import {noChromeImports} from './rules/no-chrome-imports.js';
import {noChromeStyles} from './rules/no-chrome-styles.js';
import {noDomBuilding} from './rules/no-dom-building.js';
import {noDomInstanceof} from './rules/no-dom-instanceof.js';
import {noForeignUi} from './rules/no-foreign-ui.js';
import {noKitClasses} from './rules/no-kit-classes.js';
import {noNavigationHandlers} from './rules/no-navigation-handlers.js';
import {noPlatformChecks} from './rules/no-platform-checks.js';
import {noRawControls} from './rules/no-raw-controls.js';

/** The kit's app-guard rules, registered as the `glass` plugin. */
export const plugin = {
    meta: {name: '@duckbug/glass-config/eslint-plugin', version: '0.1.0'},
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
    },
};

export default plugin;
