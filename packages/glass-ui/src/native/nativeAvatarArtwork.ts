import {getAvatarStyleByInitials, getInitials} from '../lib/avatar/getInitials';

/** Drawn on a 48-unit grid; the pixels cover a 48 pt circle at 2x. */
const SCALE = 2;
const SIZE = 48 * SCALE;
// Points inside the photo, inset or not: a photo cannot repeat the plain fill on all of them.
const SAMPLES = [
    [24, 24],
    [18, 18],
    [30, 18],
    [18, 30],
    [30, 30],
];
const samplePixels = (context: CanvasRenderingContext2D) => {
    if (typeof context.getImageData !== 'function') return null;
    const pixels = context.getImageData(0, 0, SIZE, SIZE).data;
    return SAMPLES.map(([x, y]) => {
        const start = (y * SIZE + x) * SCALE * 4;
        return pixels.slice(start, start + 4).join();
    });
};

/**
 * Share the rendered Avatar foundation with native controls and picker rows.
 * With a photo it returns undefined when the photo did not reach the canvas: a
 * loaded but undecoded image can draw blank on a device, leaving the plain
 * palette circle in place of the picture.
 */
export function paintNativeAvatar(node: Element, image?: HTMLImageElement) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    context.scale(SCALE, SCALE);
    const style = (node.ownerDocument.defaultView ?? window).getComputedStyle(node);
    const initials =
        node.textContent?.trim() || getInitials(node.getAttribute('aria-label') ?? '', 2);
    const palette = getAvatarStyleByInitials(initials);
    context.beginPath();
    context.arc(24, 24, 24, 0, Math.PI * 2);
    context.fillStyle = ['transparent', 'rgba(0, 0, 0, 0)'].includes(style.backgroundColor)
        ? palette.background
        : style.backgroundColor;
    context.fill();
    context.clip();
    if (image) {
        const crop = Math.min(image.naturalWidth, image.naturalHeight);
        const inset = node.querySelector('svg') ? 11 : 0;
        const fill = samplePixels(context);
        context.drawImage(
            image,
            (image.naturalWidth - crop) / 2,
            (image.naturalHeight - crop) / 2,
            crop,
            crop,
            inset,
            inset,
            48 - inset * 2,
            48 - inset * 2,
        );
        const drawn = fill && samplePixels(context);
        if (fill && drawn?.every((pixel, index) => pixel === fill[index])) return undefined;
    } else {
        context.fillStyle = style.color || palette.color;
        context.font = `600 20px ${style.fontFamily || 'system-ui'}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(initials, 24, 24);
    }
    return canvas.toDataURL('image/png');
}
