/**
 * Main-thread surface motion for layers that carry native glass anchors.
 *
 * WebKit runs CSS `transform` transitions in Core Animation, outside the web main thread,
 * while native controls follow their DOM anchors through per-frame IPC. Driving the
 * surface from requestAnimationFrame keeps the page and the native siblings on the same
 * clock, exactly like a finger-driven drag.
 */

export const prefersReducedMotion = () =>
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Critically damped responses (seconds) matching the curves these surfaces used as CSS:
 * `--dg-ease-drawer` over 240-280ms tracks omega = 36, and the workspace layer `linear()`
 * spring is `1 - (1 + 24t) * exp(-24t)`, omega = 24.
 */
export const NAVIGATION_SPRING_RESPONSE = (2 * Math.PI) / 36;
export const LAYER_SPRING_RESPONSE = (2 * Math.PI) / 24;

const FRAME_MS = 1000 / 60;
/**
 * The most one frame advances a spring. A frame the main thread stalls (a screen mounting under
 * a push) slows the motion for that frame instead of skipping it: the surface keeps moving
 * continuously, where a wall clock would make it jump half the screen at once.
 */
const MAX_STEP_MS = 25;
const SETTLE_DISTANCE_PX = 0.5;
const SETTLE_VELOCITY_PX_S = 12;

export type SpringOptions = {
    from: number;
    to: number;
    /** Initial velocity in px/s, positive towards larger values. */
    velocity?: number;
    response?: number;
    /** A ratio below 1 lets the spring pass its target before settling. */
    dampingRatio?: number;
    /** Hard bounds; crossing the target settles exactly on it without overshoot. */
    min?: number;
    max?: number;
    onFrame: (value: number) => void;
    onSettle?: () => void;
};

export type SpringHandle = {
    readonly target: number;
    /** Current value and velocity, for an interrupting gesture or a retargeted spring. */
    sample: () => {value: number; velocity: number};
    cancel: () => void;
    readonly settled: boolean;
};

function springPose(offset: number, velocity: number, omega: number, dampingRatio: number) {
    if (dampingRatio >= 1) {
        const coefficient = velocity + omega * offset;
        return (t: number) => {
            const decay = Math.exp(-omega * t);
            return {
                displacement: (offset + coefficient * t) * decay,
                speed: (velocity - omega * coefficient * t) * decay,
            };
        };
    }
    const damping = omega * dampingRatio;
    const frequency = omega * Math.sqrt(1 - dampingRatio ** 2);
    const coefficient = (velocity + damping * offset) / frequency;
    return (t: number) => {
        const sin = Math.sin(frequency * t);
        const cos = Math.cos(frequency * t);
        const decay = Math.exp(-damping * t);
        const wave = offset * cos + coefficient * sin;
        return {
            displacement: wave * decay,
            speed: (frequency * (coefficient * cos - offset * sin) - damping * wave) * decay,
        };
    };
}

/**
 * Animate a scalar with a critically damped spring by default.
 * The first value is applied synchronously so no frame shows a stale style.
 */
export function animateSpring({
    from,
    to,
    velocity = 0,
    response = NAVIGATION_SPRING_RESPONSE,
    dampingRatio = 1,
    min = -Infinity,
    max = Infinity,
    onFrame,
    onSettle,
}: SpringOptions): SpringHandle {
    const omega = (2 * Math.PI) / response;
    const offset = from - to;
    const evaluate = springPose(offset, velocity, omega, dampingRatio);
    // The spring's own clock: it starts on the first frame, like a CSS animation, so main-thread
    // work between the call and that frame (mounting a heavy sheet) cannot make the first frame
    // jump ahead, and each later frame advances it by at most MAX_STEP_MS.
    let elapsed = 0;
    let previous: number | undefined;
    let frame: number | undefined;
    let settled = false;
    let value = from;
    let current = velocity;
    const finish = () => {
        settled = true;
        value = to;
        current = 0;
        onFrame(to);
        onSettle?.();
    };
    const step = () => {
        frame = undefined;
        if (settled) return;
        // Not the rAF frame time: under load it can trail the start or repeat across callbacks,
        // which would hold the surface still for frames and then jump.
        const now = performance.now();
        // The first frame already advances by one frame, so no two frames show the same pose.
        elapsed +=
            previous === undefined ? FRAME_MS : Math.min(Math.max(0, now - previous), MAX_STEP_MS);
        previous = now;
        const {displacement, speed} = evaluate(elapsed / 1000);
        const crossed =
            dampingRatio >= 1 && offset !== 0 && Math.sign(displacement) !== Math.sign(offset);
        if (
            crossed ||
            (Math.abs(displacement) < SETTLE_DISTANCE_PX && Math.abs(speed) < SETTLE_VELOCITY_PX_S)
        ) {
            finish();
            return;
        }
        value = Math.min(max, Math.max(min, to + displacement));
        current = speed;
        onFrame(value);
        frame = requestAnimationFrame(step);
    };
    if (from === to && velocity === 0) finish();
    else {
        onFrame(Math.min(max, Math.max(min, from)));
        frame = requestAnimationFrame(step);
    }
    return {
        target: to,
        sample: () => ({value, velocity: current}),
        cancel: () => {
            if (frame !== undefined) cancelAnimationFrame(frame);
            frame = undefined;
            settled = true;
        },
        get settled() {
            return settled;
        },
    };
}

const VELOCITY_WINDOW_MS = 100;

/** Release velocity from the latest samples only, as UIPanGestureRecognizer reports it. */
export function createVelocityTracker(windowMs = VELOCITY_WINDOW_MS) {
    let samples: {value: number; time: number}[] = [];
    return {
        add(value: number, time: number) {
            samples.push({value, time});
            const horizon = time - windowMs;
            while (samples.length > 2 && samples[0].time < horizon) samples.shift();
        },
        /**
         * px/s; zero when the finger rested before release, null when the input carried no
         * usable timing (every sample shares one timestamp).
         */
        velocity(now: number): number | null {
            if (samples.length < 2 || samples[samples.length - 1].time - samples[0].time < 1)
                return null;
            const recent = samples.filter((sample) => sample.time >= now - windowMs);
            if (recent.length < 2) return 0;
            const first = recent[0];
            const last = recent[recent.length - 1];
            const elapsed = last.time - first.time;
            if (elapsed < 1) return 0;
            return ((last.value - first.value) / elapsed) * 1000;
        },
        reset() {
            samples = [];
        },
    };
}

export type SurfaceDriverOptions = {
    surface: () => HTMLElement | null;
    /** Write one frame of the surface pose. */
    paint: (value: number) => void;
    /** Remove every inline style `paint` wrote. */
    clear: () => void;
};

/**
 * Finger tracking, release spring and rest for one translated surface. A new finger catches a
 * moving surface where it is, and a retarget to the same rest keeps the spring under way.
 * Surfaces can be shared (the menu and Back both move the shell): `clear` runs only for poses
 * this driver painted.
 */
export function createSurfaceDriver({surface, paint, clear}: SurfaceDriverOptions) {
    let spring: SpringHandle | null = null;
    let offset = 0;
    let owned = false;
    let drag: {shift: number} | null = null;
    const tracker = createVelocityTracker();
    const value = () => spring?.sample().value ?? offset;
    const draw = (next: number) => {
        owned = true;
        offset = next;
        paint(next);
    };
    const stop = () => {
        spring?.cancel();
        spring = null;
    };
    const restore = () => {
        if (owned) clear();
        owned = false;
    };
    return {
        value,
        stop,
        restore,
        get dragging() {
            return drag !== null;
        },
        /** Record a rest pose that is held by other means (a responsive stylesheet value). */
        rest(next: number, holds = owned) {
            offset = next;
            owned = holds;
        },
        /** Follow the finger; `base` is the pose the gesture reports its distance from. */
        track(next: number, base: number, max: number) {
            if (!drag) {
                const from = value();
                stop();
                drag = {shift: from - base};
                tracker.reset();
                surface()?.setAttribute('data-navigation-dragging', 'true');
            }
            const clamped = Math.min(max, Math.max(0, next + drag.shift));
            tracker.add(clamped, performance.now());
            draw(clamped);
        },
        /** End finger tracking and return its release velocity in px/s. */
        release() {
            if (!drag) return 0;
            drag = null;
            surface()?.removeAttribute('data-navigation-dragging');
            return tracker.velocity(performance.now()) ?? 0;
        },
        animate(
            to: number,
            {velocity = 0, max, onSettle}: {velocity?: number; max: number; onSettle: () => void},
        ) {
            if (spring && !spring.settled && spring.target === to) return;
            const from = value();
            stop();
            const settle = () => {
                spring = null;
                offset = to;
                onSettle();
            };
            if ((from === to && velocity === 0) || prefersReducedMotion()) {
                settle();
                return;
            }
            spring = animateSpring({
                from,
                to,
                velocity,
                min: 0,
                max,
                onFrame: draw,
                onSettle: settle,
            });
        },
    };
}

export type SurfaceDriver = ReturnType<typeof createSurfaceDriver>;
