import {presentationFrame} from '@duckbugio/glass-native';
import type {Geometry, Rect, Transform} from './mediaZoom';

/** The elements the viewer moves, outside React. */
export type ViewerElements = {
    frame: HTMLElement;
    pager: HTMLElement;
    track: HTMLElement;
    backdrop: HTMLElement;
};

/** A crop of the media while it flies to or from its thumbnail, in its own pixels. */
export type Clip = {x: number; y: number; radius: number};

/** What one frame of the viewer shows. */
export type ViewerFrame = {
    position: number;
    backdrop: number;
    transform: Transform;
    clip: Clip | null;
    fade: number;
};

/** The media element of the page at `index`: the picture, the video or the file's card. */
export function findTarget(track: HTMLElement | undefined, index: number): HTMLElement | null {
    const page = track?.querySelector<HTMLElement>(`[data-page="${index}"]`);
    return page?.querySelector<HTMLElement>('[data-media-target]') ?? null;
}

/** Where the media is laid out, fitted, in the pager (its layout box: no transform counts). */
export function measureGeometry(pager: HTMLElement, target: HTMLElement | null): Geometry {
    const width = target ? target.offsetWidth : 0;
    const height = target ? target.offsetHeight : 0;
    const left = target ? target.offsetLeft : 0;
    const top = target ? target.offsetTop : 0;
    return {
        box: {width, height},
        center: {x: left + width / 2, y: top + height / 2},
        view: {width: pager.clientWidth, height: pager.clientHeight},
    };
}

export function clearStyles(target: HTMLElement) {
    Object.assign(target.style, {transform: '', clipPath: '', opacity: ''});
}

const clipPath = (clip: Clip | null) =>
    clip && (clip.x > 0.01 || clip.y > 0.01 || clip.radius > 0.01)
        ? `inset(${clip.y}px ${clip.x}px round ${clip.radius}px)`
        : '';

/** One frame: transforms and opacities only, nothing that lays out. */
export function writeFrame(
    elements: ViewerElements,
    target: HTMLElement | null,
    frame: ViewerFrame,
) {
    Object.assign(elements.track.style, {transform: `translate3d(${frame.position}px, 0, 0)`});
    Object.assign(elements.backdrop.style, {opacity: String(frame.backdrop)});
    if (!target) return;
    const {scale, x, y} = frame.transform;
    Object.assign(target.style, {
        transform: scale === 1 && !x && !y ? '' : `translate3d(${x}px, ${y}px, 0) scale(${scale})`,
        clipPath: clipPath(frame.clip),
        opacity: frame.fade < 1 ? String(Math.max(0, frame.fade)) : '',
    });
}

type Box = {left: number; top: number; right: number; bottom: number};

const outside = (rect: Box, frame: Box) =>
    rect.bottom < frame.top ||
    rect.top > frame.bottom ||
    rect.right < frame.left ||
    rect.left > frame.right;

const radiusOf = (element: Element) =>
    parseFloat(
        element.ownerDocument.defaultView?.getComputedStyle(element).borderTopLeftRadius ?? '',
    ) || 0;

/**
 * How far the page of `from` is from the page of `to` in the window: nothing within one page;
 * between a sheet and the viewer's own full-screen page (iOS), what the native side reports.
 */
async function pageShift(from: Document, to: Document) {
    if (from === to) return {x: 0, y: 0};
    const [source, target] = await Promise.all([presentationFrame(from), presentationFrame(to)]);
    if (!source || !target) return null;
    return {x: source.x - target.x, y: source.y - target.y};
}

/**
 * Where the thumbnail is in the pager, and its corner radius; null when it is gone or
 * scrolled away (nothing to fly into). The thumbnail may be in another page than the viewer
 * (a task sheet under the full-screen viewer on iOS).
 */
export async function originRect(
    pager: HTMLElement,
    found: Element | null | undefined,
): Promise<{rect: Rect; radius: number} | null> {
    if (!found?.isConnected) return null;
    const element = found.matches('img, video')
        ? found
        : (found.querySelector('img, video') ?? found);
    const rect = element.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return null;
    const shift = await pageShift(found.ownerDocument, pager.ownerDocument);
    if (!shift || !pager.isConnected) return null;
    const frame = pager.getBoundingClientRect();
    const left = rect.left + shift.x - frame.left;
    const top = rect.top + shift.y - frame.top;
    const box = {left, top, right: left + rect.width, bottom: top + rect.height};
    if (outside(box, {left: 0, top: 0, right: frame.width, bottom: frame.height})) return null;
    return {
        rect: {left, top, width: rect.width, height: rect.height},
        radius: radiusOf(element) || radiusOf(found),
    };
}

/** The thumbnail of the item on screen is hidden while the viewer shows it, as Photos does. */
export class OriginHider {
    private hidden: {element: HTMLElement; visibility: string} | null = null;

    hide(found: Element | null | undefined) {
        const element = found as HTMLElement | null | undefined;
        if (!element?.style || this.hidden?.element === element) return;
        this.restore();
        this.hidden = {element, visibility: element.style.visibility};
        element.style.visibility = 'hidden';
    }

    restore() {
        if (!this.hidden) return;
        this.hidden.element.style.visibility = this.hidden.visibility;
        this.hidden = null;
    }
}
