import {
    FIT,
    type Geometry,
    PAGE_GAP,
    type Transform,
    clamp,
    originTransform,
    stepIndex,
    zoomAt,
} from './mediaZoom';
import {
    PAGE,
    Runner,
    SETTLE,
    type Spring,
    ZOOM,
    lerp,
    springProgress,
    tweenProgress,
} from './motion';
import {
    type Clip,
    OriginHider,
    type ViewerElements,
    clearStyles,
    findTarget,
    measureGeometry,
    originRect,
    writeFrame,
} from './viewerDom';

/** What the viewer asks of the React side. */
export type ViewerHost = {
    count: () => number;
    isImage: (index: number) => boolean;
    /** The thumbnail the item opened from, if it is still on the page. */
    origin: (index: number) => Element | null | undefined;
    /** A page settled on another item. */
    commitIndex: (index: number) => void;
    /** The close animation ended. */
    closed: () => void;
    /** The zoom settled at a scale. */
    zoomChanged: (scale: number) => void;
    /** A single tap: the top bar and the strip show or hide. */
    toggleChrome: () => void;
};

/** The transform and crop that put the media over its thumbnail. */
type Mapped = ReturnType<typeof originTransform>;

export type Phase = 'waiting' | 'opening' | 'open' | 'closing';

/** How long the viewer waits for the first image before it opens without it. */
const OPEN_WAIT_MS = 400;
const CLOSE: Spring = {response: 0.36, damping: 0.9};

export const reducedMotion = () =>
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const lerpTransform = (from: Transform, to: Transform, progress: number): Transform => ({
    scale: lerp(from.scale, to.scale, progress),
    x: lerp(from.x, to.x, progress),
    y: lerp(from.y, to.y, progress),
});

const scaleClip = (clip: Clip, share: number): Clip => ({
    x: clip.x * share,
    y: clip.y * share,
    radius: clip.radius * share,
});

/**
 * What the viewer shows and how it moves (build 1364): the current page, its media's
 * transform, the backdrop, and the springs that open it out of its thumbnail, close it back
 * into it, slide the pages and settle a zoom. The gestures are `ViewerController`'s.
 */
export class ViewerStage {
    index: number;
    protected readonly host: ViewerHost;
    protected elements: ViewerElements | null = null;
    protected target: HTMLElement | null = null;
    protected geometry: Geometry = {
        box: {width: 0, height: 0},
        center: {x: 0, y: 0},
        view: {width: 0, height: 0},
    };
    protected transform: Transform = FIT;
    protected clip: Clip | null = null;
    protected fade = 0;
    protected backdrop = 0;
    protected offset = 0;
    protected phase: Phase = 'waiting';
    protected readonly runner = new Runner();
    protected animating: 'page' | 'other' | null = null;
    private readonly origins = new OriginHider();
    private readonly shown = new Set<number>();
    private openTimer: ReturnType<typeof setTimeout> | null = null;

    constructor(index: number, host: ViewerHost) {
        this.index = index;
        this.host = host;
    }

    get zoomed() {
        return this.transform.scale > 1.01;
    }

    /** The item at `index` can be shown (its image loaded): the first one opens the viewer. */
    ready(index: number) {
        this.shown.add(index);
        if (index !== this.index) return;
        if (this.phase === 'waiting') this.open();
        else if (this.phase === 'open' && !this.runner.running) {
            this.acquire();
            this.write();
        }
    }

    /** React rendered `index` (a thumbnail, or a page this stage committed). */
    sync(index: number) {
        if (this.phase === 'closing') {
            // The close runs on to its end and tells the host; stopping it would keep the viewer.
            this.index = index;
            return;
        }
        if (index !== this.index) {
            this.settleOpening();
            this.halt();
            this.switchTo(index);
            this.host.zoomChanged(1);
        } else if (!this.target?.isConnected) {
            this.acquire();
        }
        this.write();
    }

    /** Closes with the motion back into the thumbnail (or away), then tells the host. */
    close(velocityY = 0) {
        if (this.phase === 'closing') return;
        this.beforeClose();
        this.runner.stop();
        this.phase = 'closing';
        const elements = this.elements;
        if (!elements) {
            this.closed();
            return;
        }
        elements.frame.dataset.phase = 'closing';
        this.offset = 0;
        if (reducedMotion()) {
            this.closeFading();
            return;
        }
        // Where the thumbnail is may take a native round trip (it is in a sheet under the
        // viewer): a few milliseconds before the flight back starts.
        this.mapToOrigin().then((mapped) => {
            if (!this.elements) return;
            if (mapped) this.closeIntoOrigin(mapped, velocityY);
            else this.closeAway(velocityY);
        });
    }

    /** The previous or next item: the pages slide (at once under Reduce Motion). */
    goTo(delta: number) {
        if (this.phase === 'closing') return;
        const next = stepIndex(this.index, delta, this.host.count());
        if (next === this.index) return;
        this.settleOpening();
        if (this.phase !== 'open' || reducedMotion() || !this.geometry.view.width) {
            this.halt();
            this.commitPage(next);
            return;
        }
        if (this.zoomed) {
            this.transform = FIT;
            this.host.zoomChanged(1);
        }
        this.slideTo(next - this.index, 0);
    }

    /** A thumbnail of the strip: straight to it. */
    jump(index: number) {
        if (this.phase === 'closing' || index === this.index) return;
        this.settleOpening();
        this.halt();
        this.commitPage(index);
    }

    zoomBy(factor: number) {
        if (!this.host.isImage(this.index) || this.phase === 'closing') return;
        this.settleOpening();
        this.animateTo(zoomAt(this.transform, factor, this.middle(), this.geometry));
    }

    resetZoom() {
        if (this.phase === 'closing') return;
        this.settleOpening();
        this.animateTo(FIT);
    }

    protected attachStage(elements: ViewerElements) {
        this.elements = elements;
        this.acquire();
        this.write();
        if (this.shown.has(this.index)) this.open();
        else this.openTimer = setTimeout(() => this.open(), OPEN_WAIT_MS);
    }

    protected detachStage() {
        this.runner.stop();
        if (this.openTimer) clearTimeout(this.openTimer);
        this.openTimer = null;
        this.origins.restore();
        this.elements = null;
    }

    /** Overridden by the gestures: a pending tap and the fingers are dropped. */
    protected beforeClose() {
        if (this.openTimer) clearTimeout(this.openTimer);
        this.openTimer = null;
    }

    /** The middle of the pager, relative to the media's centre. */
    protected middle() {
        const {view, center} = this.geometry;
        return {x: view.width / 2 - center.x, y: view.height / 2 - center.y};
    }

    protected animate(
        step: (dt: number) => boolean,
        finish?: () => void,
        kind: 'page' | 'other' = 'other',
    ) {
        this.animating = kind;
        this.runner.run(step, () => {
            this.animating = null;
            finish?.();
        });
    }

    protected animateTo(to: Transform) {
        const from = {...this.transform};
        if (this.phase !== 'open' || reducedMotion()) {
            this.transform = to;
            this.write();
            this.host.zoomChanged(to.scale);
            return;
        }
        this.animate(
            springProgress(SETTLE, 0, (value) => {
                this.transform = lerpTransform(from, to, value);
                this.write();
            }),
            () => this.host.zoomChanged(to.scale),
        );
    }

    protected slideTo(direction: number, velocity: number) {
        const from = this.offset;
        const to = -direction * this.step();
        const distance = to - from;
        const progress = Math.abs(distance) > 1 ? velocity / distance : 0;
        this.animate(
            springProgress(PAGE, clamp(progress, -0.02, 0.02), (value) => {
                this.offset = lerp(from, to, value);
                this.write();
            }),
            () => {
                if (direction) this.commitPage(this.index + direction);
                else {
                    this.offset = 0;
                    this.write();
                }
            },
            'page',
        );
    }

    protected step() {
        return this.geometry.view.width + PAGE_GAP;
    }

    protected measure() {
        const pager = this.elements?.pager;
        if (!pager) return;
        if (!this.target?.isConnected) this.target = findTarget(this.elements?.track, this.index);
        this.geometry = measureGeometry(pager, this.target);
    }

    protected write() {
        if (!this.elements) return;
        writeFrame(this.elements, this.target, {
            position: -this.index * this.step() + this.offset,
            backdrop: this.backdrop,
            transform: this.transform,
            clip: this.clip,
            fade: this.fade,
        });
    }

    private open() {
        if (this.phase !== 'waiting' || !this.elements) return;
        if (this.openTimer) clearTimeout(this.openTimer);
        this.openTimer = null;
        this.acquire();
        this.phase = 'opening';
        this.mapToOrigin().then((mapped) => {
            if (this.phase === 'opening' && this.elements) this.flyIn(mapped);
        });
    }

    private flyIn(mapped: Mapped) {
        this.origins.hide(this.host.origin(this.index));
        const finish = () => {
            this.phase = 'open';
            this.transform = FIT;
            this.clip = null;
            this.fade = 1;
            this.backdrop = 1;
            this.write();
        };
        if (reducedMotion()) {
            this.animate(
                tweenProgress(180, (value) => {
                    this.fade = value;
                    this.backdrop = value;
                    this.write();
                }),
                finish,
            );
            return;
        }
        const from = mapped?.transform ?? {scale: 0.92, x: 0, y: 0};
        this.fade = mapped ? 1 : 0;
        this.animate(
            springProgress(mapped ? ZOOM : SETTLE, 0, (value) => {
                const shown = clamp(value, 0, 1);
                this.transform = lerpTransform(from, FIT, value);
                if (mapped) this.clip = scaleClip(mapped.clip, Math.max(0, 1 - value));
                else this.fade = shown;
                this.backdrop = shown;
                this.write();
            }),
            finish,
        );
    }

    private closeFading() {
        const from = {fade: this.fade, backdrop: this.backdrop};
        this.animate(
            tweenProgress(160, (value) => {
                this.fade = from.fade * (1 - value);
                this.backdrop = from.backdrop * (1 - value);
                this.write();
            }),
            () => this.closed(),
        );
    }

    private closeIntoOrigin(mapped: NonNullable<Mapped>, velocityY: number) {
        this.origins.hide(this.host.origin(this.index));
        const from = {...this.transform};
        const to = mapped.transform;
        const backdrop = this.backdrop;
        const distance = to.y - from.y;
        const velocity = Math.abs(distance) > 1 ? velocityY / distance : 0;
        this.animate(
            springProgress(CLOSE, clamp(velocity, -0.02, 0.02), (value) => {
                this.transform = lerpTransform(from, to, value);
                this.clip = scaleClip(mapped.clip, clamp(value, 0, 1));
                this.backdrop = Math.max(0, backdrop * (1 - value));
                this.write();
            }),
            () => this.closed(),
        );
    }

    /** No thumbnail to go back to: away in the drag's direction, or a small fade. */
    private closeAway(velocityY: number) {
        const from = {...this.transform};
        const dragged = Math.abs(from.y) > 20 || Math.abs(velocityY) > 0.2;
        const direction = Math.sign(from.y || velocityY) || 1;
        const to = dragged
            ? {...from, y: direction * this.geometry.view.height}
            : {scale: from.scale * 0.92, x: from.x, y: from.y};
        const distance = to.y - from.y;
        const velocity = dragged && Math.abs(distance) > 1 ? velocityY / distance : 0;
        const {fade, backdrop} = this;
        this.animate(
            springProgress(SETTLE, clamp(velocity, -0.02, 0.02), (value) => {
                const shown = clamp(value, 0, 1);
                this.transform = lerpTransform(from, to, value);
                this.fade = fade * (1 - shown);
                this.backdrop = backdrop * (1 - shown);
                this.write();
            }),
            () => this.closed(),
        );
    }

    private closed() {
        this.origins.restore();
        this.host.closed();
    }

    private async mapToOrigin(): Promise<Mapped> {
        const pager = this.elements?.pager;
        if (!pager || !this.host.isImage(this.index)) return null;
        const origin = await originRect(pager, this.host.origin(this.index));
        if (!origin) return null;
        return originTransform(origin.rect, this.geometry.center, this.geometry.box, origin.radius);
    }

    /**
     * A page turn while the viewer flies in: it is open at once. Stopping the flight alone would
     * leave the backdrop and the picture where the motion was, half shown for good.
     */
    private settleOpening() {
        if (this.phase !== 'opening') return;
        this.halt();
        this.phase = 'open';
        this.transform = FIT;
        this.clip = null;
        this.fade = 1;
        this.backdrop = 1;
    }

    /** Stops the motion in hand: what it was doing is over, a pointer starts afresh. */
    private halt() {
        this.runner.stop();
        this.animating = null;
    }

    private commitPage(index: number) {
        this.switchTo(index);
        this.write();
        this.host.zoomChanged(1);
        this.host.commitIndex(index);
    }

    private switchTo(index: number) {
        this.origins.restore();
        if (this.target) clearStyles(this.target);
        this.target = null;
        this.index = index;
        this.offset = 0;
        this.transform = FIT;
        this.clip = null;
        this.acquire();
        if (this.phase === 'open' || this.phase === 'opening')
            this.origins.hide(this.host.origin(index));
    }

    /** The current page's media element, measured. */
    private acquire() {
        const target = findTarget(this.elements?.track, this.index);
        if (this.target && target !== this.target) clearStyles(this.target);
        this.target = target;
        this.measure();
    }
}
