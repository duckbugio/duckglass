import type {MountOptions} from '@duckbugio/glass-native';
import type {RefObject} from 'react';

type Call = [options: MountOptions, enabled: boolean, anchor: RefObject<HTMLElement | null>];

/**
 * The native glass bridge as the ported native-surface tests see it: every mount and update the
 * kit sends to the plugin is recorded, and a surface reports itself drawn once `ready` is set.
 * Each test file routes the plugin's React hook here with
 * `mockNativeReact` and `mockNativeBridge` (imported inside the `vi.mock` factories, which are
 * hoisted above static imports), and stubs `TAURI_ENV_PLATFORM`.
 */
export const native = {
    ready: false,
    calls: [] as Call[],
    reset() {
        this.ready = false;
        this.calls.length = 0;
    },
    /** The latest model sent for a presentation, with whether it was enabled. */
    last(presentation: MountOptions['presentation'], enabledOnly = false) {
        return this.calls.findLast(
            ([options, enabled]) =>
                options.presentation === presentation && (!enabledOnly || enabled),
        );
    },
    /** The latest model of the control drawn over the element matching `selector`. */
    control(selector: string) {
        return this.calls.findLast(([, , anchor]) => anchor.current?.matches(selector))?.[0];
    },
};

export async function mockNativeReact(original: () => Promise<Record<string, unknown>>) {
    return {
        ...(await original()),
        useNativeNavigation: (
            anchor: RefObject<HTMLElement | null>,
            options: MountOptions,
            enabled = true,
        ) => {
            native.calls.push([options, enabled, anchor]);
            return enabled && native.ready;
        },
    };
}

export async function mockNativeBridge(original: () => Promise<Record<string, unknown>>) {
    return {
        ...(await original()),
        getCapabilities: async () => ({
            available: true,
            liquidGlass: true,
            engine: 'liquid-glass' as const,
            platform: 'ios',
            phone: true,
            header: true,
            filterRail: true,
        }),
    };
}

export const POSTER = 'data:image/png;base64,cG9zdGVy';

/**
 * JSDOM loads no images and has no canvas, so a control's poster artwork (the menu's panel icon)
 * would stay pending and keep it out of the native header. Images decode at once and every
 * raster reads back as `POSTER`.
 */
export function stubPosterRaster(vi: {stubGlobal: (name: string, value: unknown) => void}) {
    vi.stubGlobal(
        'Image',
        class {
            onload: (() => void) | null = null;
            onerror: (() => void) | null = null;
            set src(_value: string) {
                queueMicrotask(() => this.onload?.());
            }
        },
    );
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        value: () => ({drawImage: () => undefined}),
    });
    Object.defineProperty(HTMLCanvasElement.prototype, 'toDataURL', {
        configurable: true,
        value: () => POSTER,
    });
}
