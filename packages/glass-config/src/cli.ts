import {resolve} from 'node:path';
import {type DoctorCheck, doctor} from './doctor.js';
import {readTheme, syncNative} from './native.js';

const USAGE = `glass <command> [--root <dir>] [--theme <file>]

  doctor   check the app: versions, plugin and capabilities, the patched wry, the macOS
           window, the iOS project (scenes, AccentColor, launch colour), index.html
  native   write the theme (src/theme.json) into the native projects: the iOS AccentColor
           and LaunchBackground colour sets and the window backgroundColor`;

const mark = (check: DoctorCheck) => {
    if (check.skipped) return '-';
    return check.ok ? '✓' : '✗';
};

/** Runs the `glass` command; returns the process exit code. */
export function run(
    argv: string[],
    log: (line: string) => unknown = (line) => process.stdout.write(`${line}\n`),
): number {
    const [command, ...rest] = argv;
    const option = (name: string) => {
        const at = rest.indexOf(`--${name}`);
        return at >= 0 ? rest[at + 1] : undefined;
    };
    const root = resolve(option('root') ?? process.cwd());
    const themeFile = option('theme');
    if (command === 'doctor') {
        const checks = doctor(root, {theme: themeFile});
        for (const check of checks) log(`${mark(check)} ${check.id}: ${check.message}`);
        const failed = checks.filter((check) => !check.ok).length;
        log(failed ? `\n${failed} problem(s)` : '\nAll checks passed');
        return failed ? 1 : 0;
    }
    if (command === 'native') {
        const theme = readTheme(root, themeFile);
        if (!theme) {
            log(`No theme file (${themeFile ?? 'src/theme.json'})`);
            return 1;
        }
        const changed = syncNative(root, theme);
        log(changed.length ? changed.map((file) => `wrote ${file}`).join('\n') : 'Up to date');
        return 0;
    }
    log(USAGE);
    return command === undefined || command === '--help' ? 0 : 1;
}
