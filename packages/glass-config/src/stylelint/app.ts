import type {Config} from 'stylelint';

import {base} from './base.js';

/** For apps: the base rules plus every style guard of the kit. */
const app: Config = {
    ...base,
    rules: {
        ...base.rules,
        'glass/no-raw-colors': true,
        'glass/no-safe-area-env': true,
        'glass/no-viewport-arithmetic': true,
        'glass/no-position-fixed': true,
        'glass/hover-in-hover-media': true,
        'glass/font-size-units': true,
        'glass/no-kit-selectors': true,
        'glass/no-kit-tokens': true,
        'glass/no-raw-radius': true,
        'glass/no-chrome-offsets': true,
        'glass/no-spacing-only-classes': true,
    },
};

export default app;
