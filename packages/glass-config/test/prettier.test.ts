import {createRequire} from 'node:module';

import {format} from 'prettier';
import {expect, it} from 'vitest';

import config from '../src/prettier.js';

it('formats like the Gravity preset: 4 spaces, single quotes, no bracket spacing, width 100', async () => {
    const source = `import { a, b } from "x"\nconst value = { first: a, second: b, third: "a fairly long string that has to wrap the line", fourth: 1 }\n`;
    expect(await format(source, {...config, filepath: 'file.ts'})).toBe(
        `import {a, b} from 'x';\nconst value = {\n    first: a,\n    second: b,\n    third: 'a fairly long string that has to wrap the line',\n    fourth: 1,\n};\n`,
    );
    expect(await format('{"a":{"b":1}}', {...config, filepath: 'file.json'})).toBe(
        '{"a": {"b": 1}}\n',
    );
});

it('ships browserslist targets that resolve', () => {
    const require = createRequire(import.meta.url);
    const queries = require('../browserslist/index.cjs') as string[];
    const browserslist = require('browserslist') as (query: string[]) => string[];
    const browsers = browserslist(queries);
    expect(browsers.some((browser) => browser.startsWith('safari '))).toBe(true);
    expect(browsers.some((browser) => browser.startsWith('ios_saf '))).toBe(true);
});
