import {useEffect} from 'react';
import type {GlassTheme} from './createGlassApp';

/**
 * The class on `<html>` while the shell's canvas paints the document: from the first paint of
 * a static `index.html` (which sets it with the literal colours of `canvasColors`) through
 * React's mount, so the page, the loading fallback and the shell never swap backgrounds.
 */
export const SHELL_CANVAS_CLASS = 'dg-shell-canvas';

/** The kit's default accent (`--dg-accent`). */
const DEFAULT_ACCENT = '#2f6fed';

/** The neutral canvas and how much of the accent tints it, per appearance. */
const CANVAS = {light: {base: '#f5f5f7', accent: 0.04}, dark: {base: '#101014', accent: 0.06}};

const channels = (hex: string) => {
    const value = /^#[\da-f]{6}$/i.test(hex.trim()) ? hex.trim().slice(1) : DEFAULT_ACCENT.slice(1);
    return [0, 2, 4].map((at) => parseInt(value.slice(at, at + 2), 16));
};

/** `color-mix(in srgb, accent share, base)`, as the shell's CSS mixes it. */
const mix = (accent: string, base: string, share: number) =>
    `#${channels(accent)
        .map((channel, index) =>
            Math.round(channel * share + channels(base)[index] * (1 - share))
                .toString(16)
                .padStart(2, '0'),
        )
        .join('')}`;

/**
 * The shell's canvas colours for a theme, as hex: the same values `--dg-shell-canvas` resolves
 * to in CSS. A static `index.html` and the native window background (Tauri `backgroundColor`,
 * the iOS launch screen) use them, so a cold start shows one colour from the first frame.
 */
export function canvasColors(theme?: GlassTheme): {light: string; dark: string} {
    const accent = theme?.accent ?? DEFAULT_ACCENT;
    return {
        light: mix(accent, CANVAS.light.base, CANVAS.light.accent),
        dark: mix(theme?.accentDark ?? accent, CANVAS.dark.base, CANVAS.dark.accent),
    };
}

/** Puts the shell's canvas on `<html>` while a shell route is mounted (not a standalone one). */
export function useShellCanvas(enabled: boolean) {
    useEffect(() => {
        const html = document.documentElement;
        html.classList.toggle(SHELL_CANVAS_CLASS, enabled);
        return () => html.classList.remove(SHELL_CANVAS_CLASS);
    }, [enabled]);
}
