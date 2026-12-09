#!/usr/bin/env node
// Packs the six npm packages of a duckglass checkout as tarballs, for an app to try a version
// that is not on the registry yet (the pre-publish path of skills/duckglass/references/start-app.md):
//
//   npm run build && node scripts/pack.mjs ../packs
//
// and prints the package.json lines that point the app at them.
import {execFileSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {relative, resolve} from 'node:path';
import process from 'node:process';

const PACKAGES = {
    '@duckbugio/glass-config': 'packages/glass-config',
    '@duckbugio/glass-icons': 'packages/glass-icons',
    '@duckbugio/glass-intl': 'packages/glass-intl',
    '@duckbugio/glass-native': 'crates/tauri-plugin-native-glass',
    '@duckbugio/glass-ui': 'packages/glass-ui',
    '@duckbugio/glass-shell': 'packages/glass-shell',
};

const out = resolve(process.argv[2] ?? 'packs');
const root = new URL('..', import.meta.url).pathname;
mkdirSync(out, {recursive: true});
const tarballs = {};
for (const [name, dir] of Object.entries(PACKAGES)) {
    const [{filename}] = JSON.parse(
        execFileSync('npm', ['pack', '--json', '--pack-destination', out], {
            cwd: resolve(root, dir),
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'inherit'],
        }),
    );
    tarballs[name] = resolve(out, filename);
}
// An app lists five of them; glass-native arrives through the kit, so it is an override. Every
// package is pinned by an override too: the kit's own dependencies on each other then resolve
// to the same tarballs instead of the registry.
const spec = (name, from) => `file:${relative(from, tarballs[name])}`;
console.log(
    JSON.stringify(
        {
            tarballs,
            note: 'In the app: node <checkout>/scripts/pack.mjs prints this; run it with --app <dir> to write it',
        },
        null,
        2,
    ),
);
const appIndex = process.argv.indexOf('--app');
if (appIndex > 0) {
    const app = resolve(process.argv[appIndex + 1]);
    const set = (key, value) =>
        execFileSync('npm', ['pkg', 'set', `${key}=${value}`], {cwd: app, stdio: 'inherit'});
    for (const name of Object.keys(PACKAGES)) {
        if (name === '@duckbugio/glass-native') continue;
        const field = name === '@duckbugio/glass-config' ? 'devDependencies' : 'dependencies';
        set(`${field}.${name}`, spec(name, app));
    }
    for (const name of Object.keys(PACKAGES)) set(`overrides.${name}`, spec(name, app));
    console.log(`${app}/package.json points at the tarballs: run npm install there`);
}
