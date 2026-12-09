import {resolve} from 'node:path';
import {type DoctorCheck, doctor} from './doctor.js';
import {init} from './init.js';
import {readTheme, syncNative} from './native.js';

const USAGE = `glass <command> [--root <dir>] [--theme <file>] [--monorepo] [--local-crates]

  init     make the template yours: glass init --name "My App" --id com.example.myapp
           [--slug my-app] (required when the name has no Latin letters); rewrites the product name, bundle id, package and crate names and the Xcode project
  doctor   check the app: packages and versions, plugin, capabilities and crates, the
           windows and the iOS project, index.html, entry, Vite, lint, copies, the skill
           (--monorepo: the template inside duckglass, path crates allowed;
            --local-crates: an app before the release tag, its crates from a checkout)
  native   write the theme (src/theme.json) into the native projects: the iOS AccentColor
           and LaunchBackground colour sets and the window backgroundColor`;

const mark = (check: DoctorCheck) => {
    if (check.skipped) return '-';
    return check.ok ? '✓' : '✗';
};

type Log = (line: string) => unknown;
type Options = {
    root: string;
    option: (name: string) => string | undefined;
    flag: (name: string) => boolean;
};

function runDoctor({root, option, flag}: Options, log: Log): number {
    const checks = doctor(root, {
        theme: option('theme'),
        monorepo: flag('monorepo'),
        localCrates: flag('local-crates'),
    });
    for (const check of checks) log(`${mark(check)} ${check.id}: ${check.message}`);
    const failed = checks.filter((check) => !check.ok).length;
    log(failed ? `\n${failed} problem(s)` : '\nAll checks passed');
    return failed ? 1 : 0;
}

function runInit({root, option}: Options, log: Log): number {
    const name = option('name');
    const id = option('id');
    const slug = option('slug');
    if (!name || !id) {
        log('glass init --name <Name> --id <bundle.id> [--slug <slug>]');
        return 1;
    }
    try {
        const changed = init(root, {name, id, slug});
        log(changed.map((file) => `wrote ${file}`).join('\n'));
        log(`\n${name} (${id}). Next: npm install, npx glass native, npx glass doctor`);
        return 0;
    } catch (error) {
        log(error instanceof Error ? error.message : String(error));
        return 1;
    }
}

function runNative({root, option}: Options, log: Log): number {
    const themeFile = option('theme');
    const theme = readTheme(root, themeFile);
    if (!theme) {
        log(`No theme file (${themeFile ?? 'src/theme.json'})`);
        return 1;
    }
    const changed = syncNative(root, theme);
    log(changed.length ? changed.map((file) => `wrote ${file}`).join('\n') : 'Up to date');
    return 0;
}

const COMMANDS: Record<string, (options: Options, log: Log) => number> = {
    doctor: runDoctor,
    init: runInit,
    native: runNative,
};

/** Runs the `glass` command; returns the process exit code. */
export function run(
    argv: string[],
    log: Log = (line) => process.stdout.write(`${line}\n`),
): number {
    const [command, ...rest] = argv;
    const option = (name: string) => {
        const at = rest.indexOf(`--${name}`);
        return at >= 0 ? rest[at + 1] : undefined;
    };
    const flag = (name: string) => rest.includes(`--${name}`);
    const handler = command === undefined ? undefined : COMMANDS[command];
    if (handler)
        return handler({root: resolve(option('root') ?? process.cwd()), option, flag}, log);
    log(USAGE);
    return command === undefined || command === '--help' ? 0 : 1;
}
