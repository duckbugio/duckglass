/**
 * The viewer's animations, on the display's frames (build 1364): springs as SwiftUI and UIKit
 * describe them (a response and a damping fraction) and the scroll view's deceleration. Each
 * one drives a number; the viewer turns it into transforms and opacities, nothing that lays
 * out.
 */

export type Spring = {
    /** Seconds of one oscillation, as SwiftUI's `response`. */
    response: number;
    /** 1 is critically damped (no overshoot); less overshoots a little. */
    damping: number;
};

/** Settling after a gesture: quick, no visible bounce. */
export const SETTLE: Spring = {response: 0.32, damping: 0.92};
/** Opening from the thumbnail and closing into it, with a hint of overshoot. */
export const ZOOM: Spring = {response: 0.42, damping: 0.84};
/** A page sliding into place after a flick. */
export const PAGE: Spring = {response: 0.36, damping: 1};

/** UIScrollView's normal deceleration rate, per millisecond. */
const DECELERATION = 0.998;
/** The longest step of the integration, so a dropped frame does not explode a spring. */
const MAX_STEP = 1000 / 120;

type Frame = (dt: number) => boolean;

const raf = (callback: (time: number) => void) =>
    typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(callback)
        : window.setTimeout(() => callback(Date.now()), 16);

const cancelRaf = (id: number) => {
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id);
    else window.clearTimeout(id);
};

/** One animation at a time: a new one (or a finger) stops the running one where it is. */
export class Runner {
    private frame: number | null = null;
    private done: (() => void) | null = null;

    get running() {
        return this.frame !== null;
    }

    /** Calls `step` with the elapsed ms every frame until it returns false, then `finish`. */
    run(step: Frame, finish?: () => void) {
        this.stop();
        this.done = finish ?? null;
        let last: number | null = null;
        const tick = (time: number) => {
            const dt = last === null ? 1000 / 60 : Math.min(64, Math.max(0, time - last));
            last = time;
            if (step(dt)) {
                this.frame = raf(tick);
                return;
            }
            this.frame = null;
            const callback = this.done;
            this.done = null;
            callback?.();
        };
        this.frame = raf(tick);
    }

    /** Stops where it is; the finish of a stopped animation is not called. */
    stop() {
        if (this.frame !== null) cancelRaf(this.frame);
        this.frame = null;
        this.done = null;
    }
}

const coefficients = ({response, damping}: Spring) => {
    const stiffness = (2 * Math.PI) / response;
    return {k: stiffness * stiffness, c: (4 * Math.PI * damping) / response};
};

/**
 * A spring from 0 to 1 (seconds of physics), started with `velocity` in progress per ms;
 * `update` gets the progress every frame.
 */
export function springProgress(spring: Spring, velocity: number, update: (value: number) => void) {
    const {k, c} = coefficients(spring);
    let x = 0;
    let v = velocity * 1000;
    return (dt: number) => {
        let left = dt;
        while (left > 0) {
            const h = Math.min(MAX_STEP, left) / 1000;
            left -= MAX_STEP;
            const a = -k * (x - 1) - c * v;
            v += a * h;
            x += v * h;
        }
        const resting = Math.abs(x - 1) < 0.0015 && Math.abs(v) < 0.01;
        update(resting ? 1 : x);
        return !resting;
    };
}

/** A linear move from 0 to 1 over `ms` (Reduce Motion: a short fade). */
export function tweenProgress(ms: number, update: (value: number) => void) {
    let elapsed = 0;
    return (dt: number) => {
        elapsed += dt;
        const value = Math.min(1, elapsed / ms);
        update(value);
        return value < 1;
    };
}

const clampTo = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** One axis of a zoomed media let go: it glides, slows down and bounces back from its edges. */
export class Glide {
    position: number;
    private velocity: number;
    private readonly min: number;
    private readonly max: number;
    private bouncing = false;

    constructor(position: number, velocity: number, min: number, max: number) {
        this.position = position;
        // px per ms
        this.velocity = velocity;
        this.min = min;
        this.max = max;
        this.bouncing = position < min || position > max;
        // An axis the media does not overflow does not glide.
        if (max - min < 0.5 && !this.bouncing) this.velocity = 0;
    }

    /** Advances by `dt` ms; false once it rests. */
    step(dt: number): boolean {
        const {k, c} = coefficients(SETTLE);
        let left = dt;
        while (left > 0) {
            const h = Math.min(MAX_STEP, left);
            left -= MAX_STEP;
            if (!this.bouncing) {
                this.velocity *= DECELERATION ** h;
                this.position += this.velocity * h;
                if (this.position < this.min || this.position > this.max) this.bouncing = true;
                continue;
            }
            // Past an edge: a spring to it, the remaining speed carried into the bounce.
            const edge = this.position < this.min ? this.min : this.max;
            const seconds = h / 1000;
            const speed = this.velocity * 1000;
            const next = speed + (-k * (this.position - edge) - c * speed) * seconds;
            this.velocity = next / 1000;
            this.position += next * seconds;
        }
        if (this.bouncing) {
            const edge = clampTo(this.position, this.min, this.max);
            if (Math.abs(this.position - edge) < 0.3 && Math.abs(this.velocity) < 0.02) {
                this.position = edge;
                return false;
            }
            return true;
        }
        return Math.abs(this.velocity) > 0.01;
    }
}

/** The finger's speed over its last ~80 ms, in px per ms. */
export class VelocityTracker {
    private samples: Array<{x: number; y: number; t: number}> = [];

    reset() {
        this.samples = [];
    }

    add(x: number, y: number, t: number) {
        this.samples.push({x, y, t});
        while (this.samples.length > 2 && t - this.samples[0].t > 100) this.samples.shift();
    }

    velocity(now: number) {
        const recent = this.samples.filter((sample) => now - sample.t <= 100);
        if (recent.length < 2) return {x: 0, y: 0};
        const first = recent[0];
        const last = recent[recent.length - 1];
        const span = last.t - first.t;
        // A finger that stopped before it lifted has no flick.
        if (span <= 0 || now - last.t > 60) return {x: 0, y: 0};
        return {x: (last.x - first.x) / span, y: (last.y - first.y) / span};
    }
}

export const lerp = (from: number, to: number, progress: number) => from + (to - from) * progress;
