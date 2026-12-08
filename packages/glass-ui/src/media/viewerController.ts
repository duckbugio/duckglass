import {
    FIT,
    MAX_SCALE,
    type Point,
    type Transform,
    dismissFollow,
    dismissIntent,
    doubleTapZoom,
    pageIntent,
    panBy,
    panLimits,
    rubberClamp,
    rubberScale,
    settle,
    zoomAt,
} from './mediaZoom';
import {Glide, SETTLE, VelocityTracker, lerp, springProgress} from './motion';
import type {ViewerElements} from './viewerDom';
import {ViewerStage, lerpTransform} from './viewerStage';

export type {ViewerHost} from './viewerStage';

type Mode = 'idle' | 'pending' | 'pan' | 'page' | 'dismiss' | 'pinch' | 'inert';
type Start = {x: number; y: number; transform: Transform; offset: number; mouse: boolean};

const TOUCH_SLOP = 8;
const MOUSE_SLOP = 3;
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_SLOP = 40;
/** A single tap waits this long to be sure it is not the first of a double tap. */
const SINGLE_TAP_MS = 260;
const WHEEL_ZOOM = 0.01;
/** Pressing these never starts a gesture: they are controls. */
const SKIP = 'video, button, a, input, [role="button"]';

/**
 * The gestures of the media viewer, outside React (build 1364): pointers in, transforms and
 * opacities out, so a drag never re-renders. As the iOS Photos and Telegram galleries: a drag
 * down (or up) closes it, the picture following the finger and the backdrop fading by the
 * distance, snapping back when not far or fast enough; a tap toggles the chrome; a double tap
 * zooms to the point; a pinch resists past its limits and springs back; a zoomed picture pans
 * with momentum, its edges resisting; a fitted one pages sideways. The mouse clicks to zoom,
 * beside the picture to close, and the wheel and the trackpad zoom and pan.
 */
export class ViewerController extends ViewerStage {
    private readonly pointers = new Map<number, Point>();
    private mode: Mode = 'idle';
    private start: Start = {x: 0, y: 0, transform: FIT, offset: 0, mouse: false};
    private startedOnMedia = false;
    private forcePage = false;
    private pinch = {distance: 0, scale: 1, local: {x: 0, y: 0}};
    private focus: Point = {x: 0, y: 0};
    private readonly velocity = new VelocityTracker();
    private lastTap: {at: number; point: Point} | null = null;
    private tapTimer: ReturnType<typeof setTimeout> | null = null;
    private resize: ResizeObserver | null = null;
    private gestureScale = 1;

    attach(elements: ViewerElements) {
        const {pager} = elements;
        pager.addEventListener('wheel', this.onWheel, {passive: false});
        pager.addEventListener('gesturestart', this.onGestureStart);
        pager.addEventListener('gesturechange', this.onGestureChange);
        if (typeof ResizeObserver === 'function') {
            this.resize = new ResizeObserver(() => this.onResize());
            this.resize.observe(pager);
        }
        this.attachStage(elements);
    }

    detach() {
        this.clearTapTimer();
        this.resize?.disconnect();
        this.resize = null;
        const pager = this.elements?.pager;
        pager?.removeEventListener('wheel', this.onWheel);
        pager?.removeEventListener('gesturestart', this.onGestureStart);
        pager?.removeEventListener('gesturechange', this.onGestureChange);
        this.detachStage();
    }

    down(event: PointerEvent) {
        if (!this.accepts(event)) return;
        this.pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
        if (this.pointers.size === 1) this.begin(event);
        else if (this.pointers.size === 2 && this.canPinch()) this.beginPinch();
    }

    move(event: PointerEvent) {
        const pointer = this.pointers.get(event.pointerId);
        if (!pointer) return;
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        if (this.mode === 'pinch') {
            this.movePinch();
            return;
        }
        if (this.pointers.size > 1) return;
        this.velocity.add(event.clientX, event.clientY, event.timeStamp);
        const dx = event.clientX - this.start.x;
        const dy = event.clientY - this.start.y;
        if (this.mode === 'pending' && !this.decide(dx, dy)) return;
        this.follow(dx, dy);
    }

    up(event: PointerEvent, cancelled = false) {
        if (!this.pointers.delete(event.pointerId)) return;
        if (this.mode === 'pinch') {
            this.endPinch();
            return;
        }
        if (this.pointers.size > 0) return;
        const velocity = this.velocity.velocity(event.timeStamp);
        const mode = this.mode;
        this.mode = 'idle';
        if (this.elements) delete this.elements.frame.dataset.dragging;
        if (mode === 'pending' && !cancelled) this.tap(event);
        else if (mode === 'pan' || mode === 'inert') this.releasePan(velocity);
        else if (mode === 'page') this.releasePage(velocity.x);
        else if (mode === 'dismiss') this.releaseDismiss(velocity.y);
    }

    protected beforeClose() {
        super.beforeClose();
        this.clearTapTimer();
        this.mode = 'idle';
        this.pointers.clear();
    }

    private accepts(event: PointerEvent) {
        if (this.phase !== 'open' || !this.elements) return false;
        if (event.pointerType === 'mouse' && event.button !== 0) return false;
        const element = event.target as Element | null;
        if (this.pointers.size === 0 && element?.closest(SKIP)) return false;
        try {
            this.elements.pager.setPointerCapture?.(event.pointerId);
        } catch {
            // A pointer the browser no longer tracks: the gesture goes on without capture.
        }
        return true;
    }

    private begin(event: PointerEvent) {
        const paging = this.animating === 'page';
        this.runner.stop();
        this.animating = null;
        this.measure();
        this.mode = 'pending';
        this.forcePage = paging || Math.abs(this.offset) > 0.5;
        this.startedOnMedia = Boolean(
            (event.target as Element | null)?.closest('[data-media-target]'),
        );
        this.start = {
            x: event.clientX,
            y: event.clientY,
            transform: {...this.transform},
            offset: this.offset,
            mouse: event.pointerType === 'mouse',
        };
        this.velocity.reset();
        this.velocity.add(event.clientX, event.clientY, event.timeStamp);
    }

    private canPinch() {
        return (
            (this.mode === 'pending' || this.mode === 'pan') &&
            this.host.isImage(this.index) &&
            !this.forcePage
        );
    }

    private decide(dx: number, dy: number): boolean {
        const slop = this.start.mouse ? MOUSE_SLOP : TOUCH_SLOP;
        if (Math.hypot(dx, dy) < slop) return false;
        this.clearTapTimer();
        this.lastTap = null;
        if (this.zoomed) this.mode = 'pan';
        else if (this.start.mouse) this.mode = 'inert';
        else if (this.forcePage || Math.abs(dx) > Math.abs(dy)) this.mode = 'page';
        else this.mode = 'dismiss';
        if (this.mode === 'dismiss' && this.elements) this.elements.frame.dataset.dragging = '';
        return true;
    }

    private follow(dx: number, dy: number) {
        const {view} = this.geometry;
        if (this.mode === 'pan') {
            const limits = panLimits(this.geometry, this.transform.scale);
            const {x, y} = this.start.transform;
            this.transform = {
                scale: this.transform.scale,
                x: rubberClamp(x + dx, limits.minX, limits.maxX, view.width),
                y: rubberClamp(y + dy, limits.minY, limits.maxY, view.height),
            };
        } else if (this.mode === 'page') {
            const step = this.step();
            const last = (this.host.count() - 1) * step;
            const position = -this.index * step + this.start.offset + dx;
            this.offset = rubberClamp(position, -last, 0, view.width) + this.index * step;
        } else if (this.mode === 'dismiss') {
            const {x, y} = this.start.transform;
            const follow = dismissFollow(x + dx, y + dy, view.height);
            this.transform = follow.transform;
            this.backdrop = follow.backdrop;
        } else {
            return;
        }
        this.write();
    }

    private beginPinch() {
        this.clearTapTimer();
        this.lastTap = null;
        const [a, b] = [...this.pointers.values()];
        const middle = this.local((a.x + b.x) / 2, (a.y + b.y) / 2);
        const {scale, x, y} = this.transform;
        this.pinch = {
            distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
            scale,
            local: {x: (middle.x - x) / scale, y: (middle.y - y) / scale},
        };
        this.focus = middle;
        this.mode = 'pinch';
    }

    private movePinch() {
        const [a, b] = [...this.pointers.values()];
        if (!a || !b) return;
        const middle = this.local((a.x + b.x) / 2, (a.y + b.y) / 2);
        const raw = (this.pinch.scale * Math.hypot(a.x - b.x, a.y - b.y)) / this.pinch.distance;
        const scale = rubberScale(raw, 1, MAX_SCALE);
        this.transform = {
            scale,
            x: middle.x - scale * this.pinch.local.x,
            y: middle.y - scale * this.pinch.local.y,
        };
        this.focus = middle;
        this.write();
    }

    private endPinch() {
        if (this.pointers.size === 1) {
            // One finger stays: it goes on panning from here.
            const [rest] = [...this.pointers.values()];
            this.mode = this.zoomed ? 'pan' : 'inert';
            this.start = {
                x: rest.x,
                y: rest.y,
                transform: {...this.transform},
                offset: this.offset,
                mouse: false,
            };
            this.velocity.reset();
            return;
        }
        if (this.pointers.size > 0) return;
        this.mode = 'idle';
        this.animateTo(settle(this.transform, this.geometry, this.focus));
    }

    private tap(event: PointerEvent) {
        const point = this.local(event.clientX, event.clientY);
        if (this.start.mouse) {
            if (this.startedOnMedia && this.host.isImage(this.index))
                this.animateTo(doubleTapZoom(this.transform, point, this.geometry));
            else if (!this.zoomed) this.close();
            return;
        }
        const last = this.lastTap;
        const double =
            last &&
            event.timeStamp - last.at < DOUBLE_TAP_MS &&
            Math.hypot(last.point.x - point.x, last.point.y - point.y) < DOUBLE_TAP_SLOP;
        this.clearTapTimer();
        if (double) {
            this.lastTap = null;
            if (this.host.isImage(this.index))
                this.animateTo(doubleTapZoom(this.transform, point, this.geometry));
            return;
        }
        this.lastTap = {at: event.timeStamp, point};
        this.tapTimer = setTimeout(() => {
            this.tapTimer = null;
            this.lastTap = null;
            this.host.toggleChrome();
        }, SINGLE_TAP_MS);
    }

    private releasePan(velocity: Point) {
        const {scale} = this.transform;
        if (scale < 1 || scale > MAX_SCALE) {
            this.animateTo(settle(this.transform, this.geometry));
            return;
        }
        if (scale <= 1.01) {
            if (this.transform.x || this.transform.y) this.animateTo(FIT);
            return;
        }
        const limits = panLimits(this.geometry, scale);
        const glideX = new Glide(this.transform.x, velocity.x, limits.minX, limits.maxX);
        const glideY = new Glide(this.transform.y, velocity.y, limits.minY, limits.maxY);
        this.animate((dt) => {
            const movingX = glideX.step(dt);
            const movingY = glideY.step(dt);
            this.transform = {scale, x: glideX.position, y: glideY.position};
            this.write();
            return movingX || movingY;
        });
    }

    private releasePage(velocity: number) {
        let direction: number = pageIntent(this.offset, velocity, this.step());
        const next = this.index + direction;
        if (next < 0 || next >= this.host.count()) direction = 0;
        this.slideTo(direction, velocity);
    }

    private releaseDismiss(velocity: number) {
        if (dismissIntent(this.transform.y, velocity)) {
            this.close(velocity);
            return;
        }
        const from = {...this.transform};
        const backdrop = this.backdrop;
        this.animate(
            springProgress(SETTLE, 0, (value) => {
                this.transform = lerpTransform(from, FIT, value);
                this.backdrop = lerp(backdrop, 1, Math.min(1, value));
                this.write();
            }),
        );
    }

    private readonly onWheel = (event: WheelEvent) => {
        if (this.phase !== 'open' || !this.host.isImage(this.index)) return;
        event.preventDefault();
        this.runner.stop();
        this.measure();
        if (event.ctrlKey || event.metaKey) {
            const at = this.local(event.clientX, event.clientY);
            const factor = Math.exp(-event.deltaY * WHEEL_ZOOM);
            this.transform = zoomAt(this.transform, factor, at, this.geometry);
        } else if (this.zoomed) {
            this.transform = panBy(this.transform, -event.deltaX, -event.deltaY, this.geometry);
        } else {
            return;
        }
        this.write();
        this.host.zoomChanged(this.transform.scale);
    };

    // Safari's own trackpad pinch (macOS WebKit sends it instead of a wheel with Ctrl).
    private readonly onGestureStart = (event: Event) => {
        event.preventDefault();
        this.gestureScale = 1;
    };

    private readonly onGestureChange = (event: Event) => {
        event.preventDefault();
        if (this.phase !== 'open' || !this.host.isImage(this.index)) return;
        const scale = (event as Event & {scale?: number}).scale ?? 1;
        this.measure();
        const factor = scale / this.gestureScale;
        this.transform = zoomAt(this.transform, factor, this.middle(), this.geometry);
        this.gestureScale = scale;
        this.write();
        this.host.zoomChanged(this.transform.scale);
    };

    private onResize() {
        if (this.phase === 'closing') return;
        if (this.animating === 'page') this.runner.stop();
        this.offset = 0;
        if (this.phase === 'open') this.transform = FIT;
        this.measure();
        this.write();
        this.host.zoomChanged(this.transform.scale);
    }

    /** A point on screen, relative to the fitted media's centre. */
    private local(x: number, y: number): Point {
        const rect = this.elements?.pager.getBoundingClientRect();
        if (!rect) return {x: 0, y: 0};
        return {
            x: x - rect.left - this.geometry.center.x,
            y: y - rect.top - this.geometry.center.y,
        };
    }

    private clearTapTimer() {
        if (this.tapTimer) clearTimeout(this.tapTimer);
        this.tapTimer = null;
    }
}
