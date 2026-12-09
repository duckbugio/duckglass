#!/usr/bin/env node
// Builds the app for the iOS Simulator, installs it on one simulator and launches it.
//
//   npm run ios:sim                                  iPhone 17
//   npm run ios:sim -- --device "iPad Pro 13-inch (M5)"
//   npm run ios:sim -- --device <udid> --no-build    reinstall the last build
//
// The build bundles `dist` (no dev server): what you see is what ships. `tauri ios dev` is the
// live-reload alternative on one device.
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import process from 'node:process';

const args = process.argv.slice(2);
const option = (name, fallback) => {
    const index = args.indexOf(name);
    return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const device = option('--device', 'iPhone 17');
const build = !args.includes('--no-build');
const root = new URL('..', import.meta.url).pathname;
const run = (command, commandArgs, options = {}) =>
    execFileSync(command, commandArgs, {stdio: 'inherit', cwd: root, ...options});
const read = (command, commandArgs) => execFileSync(command, commandArgs, {encoding: 'utf8'});

const config = JSON.parse(readFileSync(join(root, 'src-tauri/tauri.conf.json'), 'utf8'));
// The Xcode project's name (`glass init` renames it with the app).
const project = /^name:\s*(\S+)/m.exec(
    readFileSync(join(root, 'src-tauri/gen/apple/project.yml'), 'utf8'),
)?.[1];
const app = join(
    root,
    `src-tauri/gen/apple/build/${project}_iOS.xcarchive/Products/Applications/${config.productName}.app`,
);

const devices = JSON.parse(read('xcrun', ['simctl', 'list', 'devices', 'available', '-j'])).devices;
const target = Object.values(devices)
    .flat()
    .find((entry) => entry.udid === device || entry.name === device);
if (!target) {
    console.error(`No available simulator named "${device}" (xcrun simctl list devices).`);
    process.exit(1);
}
if (target.state !== 'Booted') run('xcrun', ['simctl', 'boot', target.udid]);
// The window is for the person watching; a Mac without Simulator.app (a headless or newer Xcode
// install) still builds, installs and launches.
try {
    execFileSync('open', ['-a', 'Simulator'], {stdio: 'ignore'});
} catch {
    console.warn('Simulator.app did not open; the app still runs on the booted simulator.');
}

if (build)
    run('npx', [
        'tauri',
        'ios',
        'build',
        '--target',
        'aarch64-sim',
        '--debug',
        '--archive-only',
        '--ci',
    ]);
if (!existsSync(app)) {
    console.error(`No build at ${app}: run without --no-build.`);
    process.exit(1);
}
run('xcrun', ['simctl', 'install', target.udid, app]);
run('xcrun', ['simctl', 'launch', target.udid, config.identifier]);
console.log(`${config.productName} runs on ${target.name} (${target.udid}).`);
