import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {expect, it} from 'vitest';

import {DEFAULT_ACCENT} from '../src/theme.js';

it('gives the native plugin the same default accent as the web', () => {
    const bridge = readFileSync(
        join(import.meta.dirname, '../../../crates/tauri-plugin-native-glass/native/GlassBridge.m'),
        'utf8',
    );
    const native = /NGDefaultTintRGB = 0x([0-9a-f]{6});/i.exec(bridge)?.[1];
    expect(`#${native?.toLowerCase()}`).toBe(DEFAULT_ACCENT);
});
