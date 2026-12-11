/**
 * The UI is running inside the Tauri desktop shell (not in the browser tab).
 * The variables `TAURI_ENV_*` graze Vite at `tauri dev`/`tauri build` (see `vite.config.ts`, `envPrefix`).
 */
export function isTauriShell(): boolean {
    return Boolean(import.meta.env?.TAURI_ENV_PLATFORM);
}
