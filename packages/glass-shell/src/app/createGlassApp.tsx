import {setTint} from '@duckbugio/glass-native';
import {type IntlOptions, createIntl, detectBrowserLanguage, intl} from '@duckbugio/glass-intl';
import {applyTheme, useAppearance, useResolvedTheme} from '@duckbugio/glass-ui/appearance';
import {installGlobalHapticsListener} from '@duckbugio/glass-ui/haptics';
import {
    ErrorBoundary,
    ToasterComponent,
    ToasterProvider,
    defaultToaster,
} from '@duckbugio/glass-ui';
import {
    installAppleNativeShellBehavior,
    installMacTitlebarBehavior,
    syncMacWindowAppearance,
} from '@duckbugio/glass-ui/platform';
import {type ComponentType, type ReactNode, StrictMode, useLayoutEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {RouterProvider, createBrowserRouter} from 'react-router';
import {type GlassRootConfig, type GlassStartup, createGlassRoutes} from './GlassLayout';
import {storedLanguage} from './language';
import {tokenCss, toneProperties} from './tones';

export type GlassTheme = {
    /** The brand colour (`--dg-accent`): the kit derives its ramp, and native controls take it. */
    accent?: string;
    /** The accent on dark surfaces, when the brand colour is too dark there. */
    accentDark?: string;
    /**
     * Status colours (`--dg-success` and the rest): iOS's system colours by default. One colour
     * serves both appearances; the `…Dark` one, when given, is used on dark surfaces.
     */
    success?: string;
    successDark?: string;
    danger?: string;
    dangerDark?: string;
    warning?: string;
    warningDark?: string;
    info?: string;
    infoDark?: string;
    /**
     * How rows are separated: `fade` (default) thins out at both ends, `plain` is a flat line.
     * A string, so a `theme.json` import fits; `glass doctor` and the Vite preset reject others.
     */
    divider?: string;
    /**
     * The app's own values for the kit's colour tokens, keyed without `--dg-`
     * (`{"filter-rail-accent": "#8839ed"}`), where the kit's derivation from the accent is not the
     * brand's colour. One value serves both appearances; `tokensDark` replaces it on dark
     * surfaces. The only way an app sets a kit token: CSS that declares one is a lint error.
     */
    tokens?: Record<string, string>;
    tokensDark?: Record<string, string>;
};

export type GlassIntlOptions = IntlOptions<string> & {
    /** The language to start in; default: the browser's, among `languages`. */
    language?: string;
};

export type GlassAppOptions = Omit<GlassRootConfig, 'startup'> & {
    theme?: GlassTheme;
    /** The app's languages; without it the shell speaks English with the kit's strings. */
    intl?: GlassIntlOptions;
    /** The app's data layer and other providers, around the router. */
    providers?: ComponentType<{children: ReactNode}>;
    startup?: GlassStartup;
    /** Router base path. */
    basename?: string;
};

export type GlassApp = {
    router: ReturnType<typeof createBrowserRouter>;
    /** Renders the app into `target` (default `#root`) once its language is loaded. */
    mount(target?: string | Element): Promise<void>;
};

const PassThrough = ({children}: {children: ReactNode}) => children;

/**
 * The accent goes to the kit's tokens before first paint and to the native controls and window
 * tint (with its dark counterpart); the app's own token values go into a `<style>` in `<head>`.
 */
export function applyAccent(theme: GlassTheme | undefined, root = document.documentElement) {
    if (theme?.accent) root.style.setProperty('--dg-accent', theme.accent);
    if (theme?.accentDark) root.style.setProperty('--dg-accent-dark', theme.accentDark);
    for (const [name, value] of Object.entries(toneProperties(theme)))
        root.style.setProperty(name, value);
    if (theme?.divider === 'plain') root.setAttribute('data-dg-divider', 'plain');
    else root.removeAttribute('data-dg-divider');
    applyTokens(theme, root.ownerDocument);
    setTint(theme?.accent, theme?.accentDark);
}

/** The app's token values in one `<style>` of the document's head, kept current. */
function applyTokens(theme: GlassTheme | undefined, document: Document) {
    const css = tokenCss(theme);
    let style = document.head.querySelector<HTMLStyleElement>('style[data-glass=tokens]');
    if (!css) {
        style?.remove();
        return;
    }
    if (!style) {
        style = document.createElement('style');
        style.setAttribute('data-glass', 'tokens');
        document.head.append(style);
    }
    if (style.textContent !== css) style.textContent = css;
}

/** The resolved theme on `<html>` and on the macOS window. */
function ThemeSync() {
    const theme = useResolvedTheme();
    const {theme: preference} = useAppearance();
    useLayoutEffect(() => {
        applyTheme(theme);
        // The window keeps its last appearance when the shell refuses.
        syncMacWindowAppearance(theme, preference).catch(() => undefined);
    }, [theme, preference]);
    return null;
}

let installed = false;

/** Process-wide behaviour of the Apple shells, installed once. */
function installPlatform() {
    if (installed) return;
    installed = true;
    installAppleNativeShellBehavior();
    installMacTitlebarBehavior();
    installGlobalHapticsListener();
}

async function prepareLanguage(options: GlassIntlOptions | undefined) {
    if (!options) return;
    const {language, ...rest} = options;
    createIntl(rest);
    const fallback = rest.fallback ?? rest.languages[0];
    const chosen =
        language && rest.languages.includes(language)
            ? language
            : (storedLanguage(rest.languages) ?? detectBrowserLanguage(rest.languages, fallback));
    try {
        await intl.prepare(chosen);
        intl.setLanguage(chosen);
    } catch {
        // A dictionary that fails to load leaves the app in its fallback language.
        await intl.prepare(fallback);
        intl.setLanguage(fallback);
    }
}

/**
 * Builds an app from its manifest and routes: the router, the providers (theme, intl, toaster,
 * navigation, header and toolbar contexts, native-glass scope), the startup boundary and the
 * chrome of every device. The app has no layout of its own.
 */
export function createGlassApp({
    theme,
    intl: intlOptions,
    providers: Providers = PassThrough,
    basename,
    ...config
}: GlassAppOptions): GlassApp {
    applyAccent(theme);
    installPlatform();
    const router = createBrowserRouter(createGlassRoutes(config), {basename});
    const language = prepareLanguage(intlOptions);
    return {
        router,
        async mount(target = '#root') {
            const container = typeof target === 'string' ? document.querySelector(target) : target;
            if (!container) throw new Error(`createGlassApp: no element matches ${String(target)}`);
            await language;
            // React's recoverable errors (a hydration or render retry that succeeded) reach the
            // same reporter as the failures.
            createRoot(container, {
                onRecoverableError: (error) => config.onError?.(error),
            }).render(
                <StrictMode>
                    <ThemeSync />
                    <ToasterProvider toaster={defaultToaster}>
                        <ErrorBoundary onError={config.onError}>
                            <Providers>
                                <RouterProvider router={router} />
                            </Providers>
                        </ErrorBoundary>
                        <ToasterComponent />
                    </ToasterProvider>
                </StrictMode>,
            );
        },
    };
}
