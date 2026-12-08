import {expect, it} from 'vitest';
import {createNativeSemanticSurface} from './nativeSemanticSurface';

const entry = (id: string, order: number, node: HTMLElement) => ({
    item: {id, title: id} as never,
    anchor: {current: node},
    current: {current: {} as never},
    order,
});

it('keeps a group in its explicit order whichever part mounts first', () => {
    const slot = document.createElement('div');
    const menu = slot.appendChild(document.createElement('span'));
    const create = slot.appendChild(document.createElement('span'));
    const surface = createNativeSemanticSurface('buttons');
    // The menu mounted first, so it comes first in the slot; create still leads.
    surface.replace('menu', entry('menu', 2, menu));
    surface.replace('create', entry('create', 1, create));
    expect(surface.items().map(({item}) => item.id)).toEqual(['create', 'menu']);
    // Without an order, document order decides as before.
    surface.replace('menu', entry('menu', 0, menu));
    surface.replace('create', entry('create', 0, create));
    expect(surface.items().map(({item}) => item.id)).toEqual(['menu', 'create']);
});
