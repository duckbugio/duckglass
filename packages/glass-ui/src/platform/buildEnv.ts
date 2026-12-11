/*
 * The app's build variables. Each is read by name, as written, so the app's bundler fills it in
 * (the kit's own build keeps them, see vite.config.ts). Where nothing did (Node, a server render
 * of the kit as a dependency) `import.meta.env` is missing and the read throws: it reads as
 * unset. Optional chaining would not do: a bundler rewrites `import.meta.env?.x` as
 * `import.meta.env.x`.
 */
const read = (get: () => unknown): unknown => {
    try {
        return get();
    } catch {
        return undefined;
    }
};
const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

/** `TAURI_ENV_PLATFORM`: the Tauri target the app was built for, none in a browser build. */
export const tauriPlatform = () => text(read(() => import.meta.env.TAURI_ENV_PLATFORM));

/** `TAURI_ENV_PLATFORM_VERSION`: the OS version the Tauri build targets. */
export const tauriPlatformVersion = () =>
    text(read(() => import.meta.env.TAURI_ENV_PLATFORM_VERSION));

/** `VITE_APP_VERSION`: the app's version, as its build sets it. */
export const appVersion = () => text(read(() => import.meta.env.VITE_APP_VERSION));

/** A development build (`vite dev`). */
export const isDevBuild = () => read(() => import.meta.env.DEV) === true;
