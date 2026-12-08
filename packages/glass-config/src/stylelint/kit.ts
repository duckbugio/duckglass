import type {Config} from 'stylelint';

import {base} from './base.js';

/**
 * For the kit: colours, safe areas, viewport sizes and fixed layers are what the kit defines, so
 * those guards are off; hover and font-size discipline stays.
 */
const kit: Config = {
    ...base,
    rules: {
        ...base.rules,
        'glass/hover-in-hover-media': true,
        'glass/font-size-units': true,
    },
};

export default kit;
