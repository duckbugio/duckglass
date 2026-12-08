import {type Sheet, prepareMenuGesture} from '@duckbug/glass-native';
import {nativeSvgSource, rasterizeNativeControlPoster} from '../native/nativeControlArtwork';

export function prepareNativeRowMenu(
    sheet: Sheet,
    items: readonly {nativeIconSelector?: string}[],
    choose: (id: string | null) => void,
    owner: Document,
    row?: HTMLElement,
) {
    const artwork = readMenuActionArtwork(sheet.actions, items, row);
    if (!artwork) return prepareMenuGesture(sheet, choose, owner, row);
    let cancelled = false;
    let disarm: (() => void) | undefined;
    artwork
        .catch(() => sheet.actions)
        .then((actions) => {
            if (!cancelled) disarm = prepareMenuGesture({...sheet, actions}, choose, owner, row);
        });
    return () => {
        cancelled = true;
        disarm?.();
    };
}

export function readMenuActionArtwork(
    actions: Sheet['actions'],
    items: readonly {nativeIconSelector?: string}[],
    row?: HTMLElement | null,
) {
    if (!row || !items.some((item) => item.nativeIconSelector)) return undefined;
    return Promise.all(
        actions.map(async (action, index) => {
            const selector = items[index].nativeIconSelector;
            const svg = selector && row.querySelector<SVGSVGElement>(selector);
            if (!svg) return action;
            const image = await rasterizeNativeControlPoster(nativeSvgSource(svg));
            return {...action, image};
        }),
    );
}
