import {icons} from '@duckbugio/glass-icons';
import {describe, expect, it, vi} from 'vitest';

vi.mock('../native/nativeControlArtwork', () => ({
    nativeSvgSource: () => 'data:row-svg',
    rasterizeNativeControlPoster: (source: string) => Promise.resolve(`png:${source}`),
}));

const {glassIconSource, readMenuActionArtwork} = await import('./nativeDropdownMenu');

const actions = [
    {id: '0', title: 'Copy link', symbol: 'doc.on.doc'},
    {id: '1', title: 'Delete', symbol: 'trash'},
];

describe('native menu artwork', () => {
    it('draws every kit icon from its own SVG, not an SF Symbol', async () => {
        const items = [{icon: icons.copy}, {icon: icons.delete}];
        const drawn = await readMenuActionArtwork(actions, items, null);
        expect(drawn?.map((action) => action.image)).toEqual([
            `png:${glassIconSource(icons.copy)}`,
            `png:${glassIconSource(icons.delete)}`,
        ]);
        expect(decodeURIComponent(glassIconSource(icons.copy) ?? '')).toContain(icons.copy.body);
    });

    it('gives the long press and the button the same image for one icon', async () => {
        // Both paths (prepareNativeRowMenu and the presented sheet) read artwork here.
        const row = document.createElement('div');
        const [fromPress, fromButton] = await Promise.all([
            readMenuActionArtwork(actions.slice(0, 1), [{icon: icons.copy}], row),
            readMenuActionArtwork(actions.slice(0, 1), [{icon: icons.copy}], null),
        ]);
        expect(fromPress?.[0].image).toBe(fromButton?.[0].image);
    });

    it('keeps rich content read from the row by its selector', async () => {
        const row = document.createElement('div');
        row.innerHTML = '<svg class="avatar"></svg>';
        const drawn = await readMenuActionArtwork(
            actions.slice(0, 1),
            [{nativeIconSelector: '.avatar', icon: icons.copy}],
            row,
        );
        expect(drawn?.[0].image).toBe('png:data:row-svg');
    });

    it('leaves a menu without icons to the system', () => {
        expect(readMenuActionArtwork(actions, [{}, {}], null)).toBeUndefined();
    });
});
