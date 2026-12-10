import {afterEach, expect, it, vi} from 'vitest';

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
