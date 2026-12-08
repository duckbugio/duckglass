import {isHTMLTag, isSvg} from '../lib/dom/guards';
import {paintNativeAvatar} from './nativeAvatarArtwork';
import {nativeSvgSource} from './nativeControlArtwork';

const SIZE = 24;
const cache = new WeakMap<Element, {key: string; image?: string}>();

const artworkNode = (label: HTMLElement) =>
    label.querySelector<HTMLElement>(
        '[data-ui-avatar], [data-ui-color], .dg-filter-menu-option__color, .lazy-lottie-icon__poster',
    ) ??
    [...label.querySelectorAll<SVGSVGElement | HTMLImageElement>('svg, img')].find(
        (node) => !node.closest('[data-native-picker-decoration]'),
    );

/** Only masks and currentColor glyphs inherit the native row tint; media keeps its colors. */
export function nativePickerArtworkIsTemplate(label: HTMLElement) {
    const node = artworkNode(label);
    if (!node || getComputedStyle(node).color !== getComputedStyle(label).color) return false;
    if (node.classList.contains('lazy-lottie-icon__poster')) return true;
    if (!isSvg(node) || node.querySelector('image, linearGradient, radialGradient')) return false;
    const parts = [node, ...node.querySelectorAll<SVGElement>('*')];
    const foreground = getComputedStyle(label).color;
    if (
        parts.some((part) => {
            const style = getComputedStyle(part);
            return ['fill', 'stroke'].some((property) => {
                const paint = style.getPropertyValue(property);
                return (
                    paint &&
                    ![
                        'none',
                        'transparent',
                        'rgba(0, 0, 0, 0)',
                        'currentColor',
                        foreground,
                    ].includes(paint)
                );
            });
        })
    )
        return false;
    const paints = parts.flatMap((part) =>
        ['fill', 'stroke'].map((property) =>
            (
                [part.style.getPropertyValue(property), part.getAttribute(property)].find(
                    Boolean,
                ) ?? ''
            ).toLowerCase(),
        ),
    );
    return (
        paints.includes('currentcolor') &&
        paints.every((paint) => ['', 'none', 'inherit', 'currentcolor'].includes(paint))
    );
}

const dotColor = (style: CSSStyleDeclaration) => {
    const explicit = style.getPropertyValue('--dg-filter-option-color').trim();
    return (
        explicit ||
        (style.backgroundColor === 'rgba(0, 0, 0, 0)' ? style.color : style.backgroundColor)
    );
};

function paintArtwork(node: Element, image?: HTMLImageElement) {
    // A photo that drew blank falls back to the initials, never to a plain circle.
    if (node.hasAttribute('data-ui-avatar'))
        return paintNativeAvatar(node, image) ?? paintNativeAvatar(node);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE * 2;
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    context.scale(2, 2);
    const style = getComputedStyle(node);
    const dot =
        node.hasAttribute('data-ui-color') ||
        node.classList.contains('dg-filter-menu-option__color');
    if (dot) {
        context.beginPath();
        context.arc(SIZE / 2, SIZE / 2, 5, 0, Math.PI * 2);
        context.fillStyle = dotColor(style);
        context.fill();
    }
    if (image) {
        const size = SIZE;
        const crop = Math.min(image.naturalWidth, image.naturalHeight);
        context.drawImage(
            image,
            (image.naturalWidth - crop) / 2,
            (image.naturalHeight - crop) / 2,
            crop,
            crop,
            0,
            0,
            size,
            size,
        );
    }
    return canvas.toDataURL('image/png');
}

/** Pass only small local PNGs to native code; authenticated avatar loading stays in React. */
export function readNativePickerArtwork(label: HTMLElement, refresh: () => void) {
    const node = artworkNode(label);
    if (!node) return undefined;
    const svg = isSvg(node) ? node : node.querySelector('svg');
    const img = isHTMLTag(node, 'img') ? node : node.querySelector('img');
    let source = svg ? nativeSvgSource(svg) : img?.src;
    if (node.classList.contains('lazy-lottie-icon__poster'))
        source = getComputedStyle(node)
            .getPropertyValue('--lottie-poster')
            .trim()
            .replace(/^url\(["']?|["']?\)$/g, '');
    const style = getComputedStyle(node);
    const key = [
        source,
        node.textContent,
        style.color,
        style.backgroundColor,
        style.getPropertyValue('--dg-filter-option-color'),
    ].join('|');
    const previous = cache.get(node);
    if (previous?.key === key) return previous.image;
    const entry: {key: string; image?: string} = {
        key,
        image: node.hasAttribute('data-ui-avatar') ? paintArtwork(node) : undefined,
    };
    cache.set(node, entry);
    if (!source) {
        entry.image = paintArtwork(node);
        return entry.image;
    }
    const image = new Image();
    image.onload = () => {
        if (cache.get(node) !== entry) return;
        try {
            entry.image = paintArtwork(node, image);
        } catch {
            return;
        }
        refresh();
    };
    image.src = source;
    return entry.image;
}
