/**
 * The geometry of the viewer, as the iOS Photos and Telegram galleries behave (build 1364):
 * pure functions, so the gestures can be tested without a screen.
 *
 * The media is laid out fitted and centred in its page; `Transform` moves it from there:
 * `scale` multiplies the fit (around its centre), `x`/`y` move it. Scale 1 with no move is
 * "fit", the state that pages and closes.
 */
export type Transform = {scale: number; x: number; y: number};
export type Size = {width: number; height: number};
/** A point relative to the fitted media's centre at rest. */
export type Point = {x: number; y: number};

/** Where the current media is: its fitted size, its centre in the pager and the pager's size. */
export type Geometry = {box: Size; center: Point; view: Size};

export const FIT: Transform = {scale: 1, x: 0, y: 0};
export const MAX_SCALE = 8;
/** The +/− buttons and the keyboard step. */
export const ZOOM_STEP = 1.5;
/** The black gap between two pages while they slide, as in Photos. */
export const PAGE_GAP = 20;
/** UIScrollView's rubber-band constant. */
const RUBBER = 0.55;

/** How far a drag goes past an edge: less and less, never more than the dimension. */
export function rubberBand(overshoot: number, dimension: number, constant = RUBBER): number {
    if (!overshoot || dimension <= 0) return 0;
    const distance = Math.abs(overshoot);
    const band = (1 - 1 / ((distance * constant) / dimension + 1)) * dimension;
    return Math.sign(overshoot) * band;
}

/** A value kept within [min, max], resisting (not stopping) past the ends. */
export function rubberClamp(value: number, min: number, max: number, dimension: number): number {
    if (value < min) return min + rubberBand(value - min, dimension);
    if (value > max) return max + rubberBand(value - max, dimension);
    return value;
}

export const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value));

/** A pinch past the smallest or largest scale resists in proportion (in log space). */
export function rubberScale(scale: number, min = 1, max = MAX_SCALE): number {
    if (scale < min) return min * Math.exp(rubberBand(Math.log(scale / min), 1));
    if (scale > max) return max * Math.exp(rubberBand(Math.log(scale / max), 1));
    return scale;
}

/**
 * How far a media of `scale` may move: it covers the pager on an axis it is larger than,
 * and stays centred on one it is not.
 */
export function panLimits({box, center, view}: Geometry, scale: number) {
    const halfWidth = (box.width * scale) / 2;
    const halfHeight = (box.height * scale) / 2;
    return {
        minX: Math.min(0, view.width - center.x - halfWidth),
        maxX: Math.max(0, halfWidth - center.x),
        minY: Math.min(0, view.height - center.y - halfHeight),
        maxY: Math.max(0, halfHeight - center.y),
    };
}

/** The transform within its limits: the scale in [1, MAX_SCALE], no gap at an edge. */
export function settle(transform: Transform, geometry: Geometry, focus?: Point): Transform {
    const scale = clamp(transform.scale, 1, MAX_SCALE);
    if (scale <= 1.001) return FIT;
    let {x, y} = transform;
    if (focus && scale !== transform.scale) {
        // The image point under the fingers stays under them.
        x = focus.x - ((focus.x - x) * scale) / transform.scale;
        y = focus.y - ((focus.y - y) * scale) / transform.scale;
    }
    const limits = panLimits(geometry, scale);
    return {
        scale,
        x: clamp(x, limits.minX, limits.maxX),
        y: clamp(y, limits.minY, limits.maxY),
    };
}

/** Zooms by `factor` keeping the media point under `at` where it is (a wheel, a button). */
export function zoomAt(transform: Transform, factor: number, at: Point, geometry: Geometry) {
    const scale = clamp(transform.scale * factor, 1, MAX_SCALE);
    const ratio = scale / transform.scale;
    return settle(
        {scale, x: at.x - (at.x - transform.x) * ratio, y: at.y - (at.y - transform.y) * ratio},
        geometry,
    );
}

/** Moves a zoomed media by a wheel, within its limits. */
export const panBy = (transform: Transform, dx: number, dy: number, geometry: Geometry) =>
    settle({...transform, x: transform.x + dx, y: transform.y + dy}, geometry);

/**
 * A double tap: back to fit when zoomed; otherwise in to the tapped point, to fill the
 * screen when that is a real zoom (a panorama, a portrait on a wide screen), else 2.5×.
 */
export function doubleTapZoom(transform: Transform, at: Point, geometry: Geometry): Transform {
    if (transform.scale > 1.01) return FIT;
    const {box, view} = geometry;
    const fill =
        box.width && box.height ? Math.max(view.width / box.width, view.height / box.height) : 0;
    const scale = fill > 1.25 ? Math.min(fill, 4) : 2.5;
    return zoomAt(transform, scale / transform.scale, at, geometry);
}

/** The fitted size of an image of `natural` size in `stage`, never upscaled. */
export function fitBox(natural: Size, stage: Size): Size {
    if (!natural.width || !natural.height) return stage;
    const ratio = Math.min(1, stage.width / natural.width, stage.height / natural.height);
    return {width: natural.width * ratio, height: natural.height * ratio};
}

/** A flick, in px per ms: past it the velocity decides, not the distance. */
export const FLICK = 0.35;

/**
 * Where a horizontal drag of the pages ends: one page on (1), one back (-1) or where it was,
 * by the flick's direction or, slower, by whether more than half of the page moved.
 */
export function pageIntent(offset: number, velocity: number, step: number): -1 | 0 | 1 {
    if (Math.abs(velocity) > FLICK) return velocity < 0 ? 1 : -1;
    if (Math.abs(offset) > step / 2) return offset < 0 ? 1 : -1;
    return 0;
}

/** How far a drag down (or up) must go to close, slower than a flick. */
export const DISMISS_DISTANCE = 100;

/**
 * Whether a vertical drag of a fitted media closes the viewer: a flick away from the centre,
 * or far enough without moving back.
 */
export function dismissIntent(dy: number, velocity: number): boolean {
    if (Math.abs(velocity) > FLICK * 1.4) return Math.sign(velocity) === Math.sign(dy) || !dy;
    return Math.abs(dy) > DISMISS_DISTANCE && Math.sign(velocity) !== -Math.sign(dy);
}

/**
 * How the media follows a drag towards closing: it moves with the finger and shrinks a
 * little; the backdrop fades by the distance.
 */
export function dismissFollow(dx: number, dy: number, height: number) {
    const share = height > 0 ? Math.min(1, Math.abs(dy) / height) : 0;
    return {
        transform: {scale: 1 - Math.min(0.3, share * 0.6), x: dx, y: dy},
        backdrop: 1 - Math.min(1, share * 2.2),
    };
}

/** The next index in a carousel that does not wrap. */
export const stepIndex = (index: number, delta: number, count: number) =>
    Math.min(count - 1, Math.max(0, index + delta));

/** A rectangle on screen. */
export type Rect = {left: number; top: number; width: number; height: number};

/**
 * The transform and clip that put the fitted media over its thumbnail (`origin`, cropped as
 * the thumbnail crops it), for the zoom from and back into it.
 */
export function originTransform(origin: Rect, restCenter: Point, box: Size, radius: number) {
    if (!box.width || !box.height || !origin.width || !origin.height) return null;
    const scale = Math.max(origin.width / box.width, origin.height / box.height);
    return {
        transform: {
            scale,
            x: origin.left + origin.width / 2 - restCenter.x,
            y: origin.top + origin.height / 2 - restCenter.y,
        },
        clip: {
            x: Math.max(0, (box.width - origin.width / scale) / 2),
            y: Math.max(0, (box.height - origin.height / scale) / 2),
            radius: radius / scale,
        },
    };
}
