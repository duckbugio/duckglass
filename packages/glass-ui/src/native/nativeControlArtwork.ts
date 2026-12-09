import {paintNativeAvatar} from './nativeAvatarArtwork';
import type {NavigationItem} from '@duckbugio/glass-native';

const cache = new WeakMap<Element, {source: string; image: Promise<string | undefined>}>();
const EXCLUDED = '.dg-filter-menu__chevron, .dg-ui-button__spinner';

/** Resolve application CSS before the standalone SVG is decoded outside the document. */
export function nativeSvgSource(svg: SVGSVGElement) {
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', '24');
    clone.setAttribute('height', '24');
    const originals = [svg, ...svg.querySelectorAll<SVGElement>('*')];
    const copies = [clone, ...clone.querySelectorAll<SVGElement>('*')];
    originals.forEach((node, index) => {
        const style = (node.ownerDocument.defaultView ?? window).getComputedStyle(node);
        for (const property of [
            'color',
            'fill',
            'stroke',
            'stroke-width',
            'fill-opacity',
            'stroke-opacity',
        ]) {
            copies[index].style.setProperty(property, style.getPropertyValue(property));
        }
    });
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
}

function rasterize(source: string): Promise<string | undefined> {
    return new Promise((resolve) => {
        const image = new Image();
        image.onerror = () => resolve(undefined);
        image.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = 48;
                const context = canvas.getContext('2d');
                if (!context) {
                    resolve(undefined);
                    return;
                }
                context.drawImage(image, 0, 0, 48, 48);
                resolve(canvas.toDataURL('image/png'));
            } catch {
                resolve(undefined);
            }
        };
        image.src = source;
    });
}

/** Rasterized icons by source, least recently used first. */
const RASTER_LIMIT = 64;
const rasters = new Map<string, Promise<string | undefined>>();
/**
 * A pushed screen mounts new controls with the icons every screen shows (back, menu, actions,
 * tabs): their rasters are shared by source, so it does not decode and encode each one again
 * while it slides in. A failed raster is not kept.
 */
export function rasterizeNativeControlPoster(source: string) {
    const cached = rasters.get(source);
    if (cached) {
        rasters.delete(source);
        rasters.set(source, cached);
        return cached;
    }
    const image = rasterize(source).then((png) => {
        if (png === undefined && rasters.get(source) === image) rasters.delete(source);
        return png;
    });
    rasters.set(source, image);
    if (rasters.size > RASTER_LIMIT) rasters.delete(rasters.keys().next().value ?? source);
    return image;
}

function avatarArtwork(avatar: HTMLElement) {
    const picture = avatar.querySelector('img')?.src;
    const style = (avatar.ownerDocument.defaultView ?? window).getComputedStyle(avatar);
    const source = [
        picture,
        avatar.textContent,
        avatar.getAttribute('aria-label'),
        style.backgroundColor,
        style.color,
    ].join('|');
    const previous = cache.get(avatar);
    if (previous?.source === source) return previous.image;
    if (!picture) return Promise.resolve(paintNativeAvatar(avatar));
    const image = paintPhoto(avatar, picture)
        .catch(() => undefined)
        .then((artwork) => {
            if (artwork) return artwork;
            // Initials stand in, uncached: the next artwork read tries the photo again.
            if (cache.get(avatar)?.source === source) cache.delete(avatar);
            return paintNativeAvatar(avatar);
        });
    cache.set(avatar, {source, image});
    return image;
}

const PHOTO_ATTEMPTS = 3;
const PHOTO_RETRY_MS = 120;

/** Decoded pixels, not just loaded bytes: a canvas can draw a loaded, undecoded photo blank. */
function decodedPhoto(picture: string) {
    const image = new Image();
    const loaded = new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('Avatar photo failed to load'));
    });
    image.src = picture;
    return (typeof image.decode === 'function' ? image.decode() : loaded).then(() => image);
}

/** The photo artwork, or undefined when it never reached the canvas. */
async function paintPhoto(avatar: HTMLElement, picture: string) {
    for (let attempt = 1; attempt <= PHOTO_ATTEMPTS; attempt++) {
        const artwork = paintNativeAvatar(avatar, await decodedPhoto(picture));
        if (artwork) return artwork;
        if (attempt < PHOTO_ATTEMPTS)
            await new Promise((resolve) => setTimeout(resolve, PHOTO_RETRY_MS * attempt));
    }
    return undefined;
}

/** The web component owns the icon; the system owns its tint, size and interaction. */
export function readNativeControlArtwork(control: HTMLElement, item: NavigationItem) {
    if (!item.symbol && !item.search) return undefined;
    const avatar = control.querySelector<HTMLElement>('[data-ui-avatar]');
    if (avatar) return avatarArtwork(avatar);
    const poster = control.querySelector<HTMLElement>('[data-native-icon-poster]');
    const eligible = (node: SVGSVGElement) => !node.closest(EXCLUDED);
    const svg =
        [...control.querySelectorAll<SVGSVGElement>('svg[data-native-icon]')].find(eligible) ??
        [...control.querySelectorAll<SVGSVGElement>('svg')].find(eligible);
    const node = poster ?? svg;
    if (!node) return undefined;
    const source =
        node.namespaceURI === 'http://www.w3.org/2000/svg' && node.localName === 'svg'
            ? nativeSvgSource(node as SVGSVGElement)
            : (node.ownerDocument.defaultView ?? window)
                  .getComputedStyle(node)
                  .getPropertyValue('--dg-native-icon-poster')
                  .trim()
                  .replace(/^url\(["']?|["']?\)$/g, '');
    if (!source) return undefined;
    const previous = cache.get(node);
    if (previous?.source === source) return previous.image;
    const image = rasterizeNativeControlPoster(source);
    cache.set(node, {source, image});
    return image;
}
