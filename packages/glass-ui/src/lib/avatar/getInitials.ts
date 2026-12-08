export const getInitials = (value: string, maxLetters = 2): string => {
    const v = (value ?? '').trim();
    if (!v) return '?';

    const base = v.includes('@') ? v.split('@')[0] : v;
    const parts = base
        .replace(/[^\p{L}0-9\s]+/gu, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    if (parts.length === 0) return base.slice(0, maxLetters).toUpperCase();

    const letters = parts
        .map((p) => p[0])
        .join('')
        .slice(0, maxLetters);
    return letters.toUpperCase();
};

const AVATAR_BG_COLORS = [
    '#2563EB', // blue
    '#7C3AED', // violet
    '#DB2777', // pink
    '#DC2626', // red
    '#EA580C', // orange
    '#CA8A04', // amber
    '#16A34A', // green
    '#059669', // emerald
    '#0EA5E9', // sky
    '#0891B2', // cyan
    '#4F46E5', // indigo
    '#9333EA', // purple
] as const;

const getLuminance = (hex: string): number => {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16) / 255;
    const g = parseInt(h.slice(2, 4), 16) / 255;
    const b = parseInt(h.slice(4, 6), 16) / 255;
    const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const rl = toLinear(r);
    const gl = toLinear(g);
    const bl = toLinear(b);
    return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
};

export const getAvatarStyleByInitials = (initials: string) => {
    const seed = (initials ?? '?').trim().toUpperCase() || '?';
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        hash = (hash * 31 + seed.charCodeAt(i)) % 2147483647;
    }
    const idx = Math.abs(hash) % AVATAR_BG_COLORS.length;
    const background = AVATAR_BG_COLORS[idx] || AVATAR_BG_COLORS[0];
    const luminance = getLuminance(background);
    const color = luminance > 0.6 ? '#111827' : '#FFFFFF';

    return {
        background,
        color,
        outline: '0 0 0 1px var(--g-color-line-generic)',
    } as const;
};
