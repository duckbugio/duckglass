import {afterEach, describe, expect, it, vi} from 'vitest';

const native = vi.hoisted(() => ({setTint: vi.fn()}));
vi.mock('@duckbugio/glass-native', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    setTint: native.setTint,
}));

const {applyAccent} = await import('../src');

afterEach(() => document.documentElement.removeAttribute('style'));

it('puts the accent on the kit tokens and on the native controls', () => {
    applyAccent({accent: '#2f6fed', accentDark: '#6b9bff'});
    const root = document.documentElement.style;
    expect(root.getPropertyValue('--dg-accent')).toBe('#2f6fed');
    expect(root.getPropertyValue('--dg-accent-dark')).toBe('#6b9bff');
    expect(native.setTint).toHaveBeenLastCalledWith('#2f6fed', '#6b9bff');
});

it('leaves the kit default and clears the native tint without an accent', () => {
    applyAccent(undefined);
    expect(document.documentElement.style.getPropertyValue('--dg-accent')).toBe('');
    expect(native.setTint).toHaveBeenLastCalledWith(undefined, undefined);
});

it('marks the root for a plain divider and clears the mark for the fading one', () => {
    applyAccent({divider: 'plain'});
    expect(document.documentElement.dataset.dgDivider).toBe('plain');
    applyAccent({divider: 'fade'});
    expect(document.documentElement.dataset.dgDivider).toBeUndefined();
});

it('computes the same canvas as the Vite preset and glass native', async () => {
    const {canvasColors} = await import('../src');
    const preset = await import('@duckbugio/glass-config/vite');
    for (const theme of [
        undefined,
        {accent: '#1f8a70'},
        {accent: '#9555f6', accentDark: '#b58bff'},
    ])
        expect(canvasColors(theme)).toEqual(preset.canvasColors(theme));
});

describe('status colours', () => {
    it('sets a colour for both appearances unless its dark one is given', async () => {
        const {toneProperties} = await import('../src');
        const root = document.createElement('div');
        applyAccent({success: '#1f8a70', danger: '#e5484d', dangerDark: '#ff6369'}, root);
        expect(root.style.getPropertyValue('--dg-success')).toBe('#1f8a70');
        expect(root.style.getPropertyValue('--dg-success-dark')).toBe('#1f8a70');
        expect(root.style.getPropertyValue('--dg-danger-dark')).toBe('#ff6369');
        expect(root.style.getPropertyValue('--dg-warning')).toBe('');
        expect(toneProperties()).toEqual({});
    });

    it('matches the preset', async () => {
        const {toneProperties} = await import('../src');
        const preset = await import('../../glass-config/src/theme');
        const theme = {info: '#0a7cff', warning: '#f5a623', warningDark: '#ffb340'};
        expect(toneProperties(theme)).toEqual(preset.toneProperties(theme));
    });
});

describe('token values', () => {
    const theme = {
        tokens: {'filter-rail-accent': '#8839ed'},
        tokensDark: {'text-accent': '#b28cff'},
    };
    const style = () => document.head.querySelector('style[data-glass=tokens]');

    it('puts them in one style that follows the theme', () => {
        applyAccent(theme);
        applyAccent(theme);
        expect(document.head.querySelectorAll('style[data-glass=tokens]')).toHaveLength(1);
        expect(style()?.textContent).toContain('--dg-filter-rail-accent:#8839ed;');
        applyAccent(undefined);
        expect(style()).toBeNull();
    });

    it('outranks the kit in both appearances', () => {
        applyAccent(theme);
        const kit = document.createElement('style');
        kit.textContent =
            '.dg-root{--dg-filter-rail-accent:#000}.dg-root_theme_dark{--dg-text-accent:#000}';
        document.head.append(kit);
        const root = document.documentElement;
        root.className = 'dg-root dg-root_theme_dark';
        const value = (name: string) => getComputedStyle(root).getPropertyValue(name).trim();
        expect(value('--dg-filter-rail-accent')).toBe('#8839ed');
        expect(value('--dg-text-accent')).toBe('#b28cff');
        kit.remove();
        root.className = '';
        applyAccent(undefined);
    });

    it('refuses what the preset refuses, since the values land in a style sheet', async () => {
        const {tokenCss} = await import('../src');
        const preset = await import('../../glass-config/src/theme');
        for (const tokens of [
            {x: 'red}body{display:none'},
            {'accent-tone': '#8839ed'},
            {'safe-top': '#8839ed'},
            {'--dg-x': '#8839ed'},
        ] as Record<string, string>[]) {
            expect(() => tokenCss({tokens})).toThrow();
            expect(() => preset.assertTheme({tokens})).toThrow();
        }
    });

    it('matches the preset', async () => {
        const {tokenCss} = await import('../src');
        const preset = await import('../../glass-config/src/theme');
        expect(tokenCss(theme)).toBe(preset.tokenCss(theme));
        expect(tokenCss()).toBe(preset.tokenCss());
    });
});
