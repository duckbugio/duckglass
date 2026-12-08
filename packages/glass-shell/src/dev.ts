// Bundlers replace `process.env.NODE_ENV` in the app's build; unbundled code counts as
// development. A module-local declaration, so the shell needs no Node types.
declare const process: {env: {NODE_ENV?: string}};

/** Development checks of the app's configuration: on in a dev build, off in production. */
export const DEV = (() => {
    try {
        return process.env.NODE_ENV !== 'production';
    } catch {
        return true;
    }
})();

const warned = new Set<string>();

/** One console warning per message. */
export function warnOnce(message: string) {
    if (!DEV || warned.has(message)) return;
    warned.add(message);
    // The one diagnostic channel of the shell: a misconfiguration a development build reports.
    globalThis.console.warn(`glass-shell: ${message}`);
}
