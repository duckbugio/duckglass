import {defineConfig} from 'vitest/config';

// Every suite runs under three process time zones, so nothing depends on the machine's zone and
// DST is exercised by a zone that has it.
const zones = ['America/New_York', 'Asia/Kathmandu', 'UTC'];

export default defineConfig({
    test: {
        environment: 'jsdom',
        include: ['test/**/*.test.ts'],
        projects: zones.map((zone) => ({
            extends: true,
            test: {name: `TZ=${zone}`, env: {TZ: zone}},
        })),
    },
});
