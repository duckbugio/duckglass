import {describe, expect, it} from 'vitest';
import {
    FIT,
    type Geometry,
    MAX_SCALE,
    dismissFollow,
    dismissIntent,
    doubleTapZoom,
    fitBox,
    originTransform,
    pageIntent,
    panLimits,
    rubberBand,
    rubberClamp,
    rubberScale,
    settle,
    stepIndex,
    zoomAt,
} from './mediaZoom';
import {Glide, VelocityTracker, springProgress} from './motion';

// A landscape picture fitted to a 400×800 phone, centred.
const geometry: Geometry = {
    box: {width: 400, height: 300},
    center: {x: 200, y: 400},
    view: {width: 400, height: 800},
};

describe('media geometry', () => {
    it('fits an image without upscaling it', () => {
        expect(fitBox({width: 1600, height: 900}, {width: 800, height: 600})).toEqual({
            width: 800,
            height: 450,
        });
        expect(fitBox({width: 200, height: 100}, {width: 800, height: 600})).toEqual({
            width: 200,
            height: 100,
        });
    });

    it('resists past an edge, less and less, never past the dimension', () => {
        expect(rubberBand(0, 400)).toBe(0);
        const small = rubberBand(50, 400);
        const large = rubberBand(500, 400);
        expect(small).toBeGreaterThan(0);
        expect(small).toBeLessThan(50);
        expect(large).toBeLessThan(400);
        expect(large / 500).toBeLessThan(small / 50);
        expect(rubberBand(-50, 400)).toBe(-small);
        expect(rubberClamp(30, 0, 100, 400)).toBe(30);
        expect(rubberClamp(150, 0, 100, 400)).toBeCloseTo(100 + rubberBand(50, 400));
    });

    it('lets a pinch go past its limits only with resistance', () => {
        expect(rubberScale(2)).toBe(2);
        expect(rubberScale(0.5)).toBeGreaterThan(0.5);
        expect(rubberScale(0.5)).toBeLessThan(1);
        expect(rubberScale(MAX_SCALE * 2)).toBeLessThan(MAX_SCALE * 2);
        expect(rubberScale(MAX_SCALE * 2)).toBeGreaterThan(MAX_SCALE);
    });

    it('pans a zoomed picture only as far as it covers the screen', () => {
        // 2×: 800×600 over 400×800: 200 to each side, nothing vertically.
        expect(panLimits(geometry, 2)).toEqual({minX: -200, maxX: 200, minY: 0, maxY: 0});
        expect(settle({scale: 2, x: 500, y: 90}, geometry)).toEqual({scale: 2, x: 200, y: 0});
    });

    it('settles a pinch back into its limits, keeping the point under the fingers', () => {
        expect(settle({scale: 0.6, x: 30, y: 10}, geometry)).toEqual(FIT);
        const over = settle({scale: MAX_SCALE * 1.5, x: 0, y: 0}, geometry, {x: 0, y: 0});
        expect(over.scale).toBe(MAX_SCALE);
        // The point at +100 stays at +100 while zooming 2×: 100 − 100·2 = −100.
        expect(zoomAt(FIT, 2, {x: 100, y: 0}, geometry)).toEqual({scale: 2, x: -100, y: 0});
    });

    it('zooms a double tap to the point, and back to fit', () => {
        // The landscape picture fills the phone's height at 800/300 ≈ 2.67×.
        const zoomed = doubleTapZoom(FIT, {x: 50, y: 0}, geometry);
        expect(zoomed.scale).toBeCloseTo(800 / 300);
        expect(zoomed.x).toBeCloseTo(50 - 50 * zoomed.scale);
        expect(doubleTapZoom(zoomed, {x: 0, y: 0}, geometry)).toEqual(FIT);
        // A picture that already fills the screen zooms 2.5×.
        const portrait = {...geometry, box: {width: 400, height: 760}};
        expect(doubleTapZoom(FIT, {x: 0, y: 0}, portrait).scale).toBe(2.5);
    });

    it('pages by a flick or by more than half a page', () => {
        expect(pageIntent(-40, -0.8, 420)).toBe(1);
        expect(pageIntent(40, 0.8, 420)).toBe(-1);
        expect(pageIntent(-250, 0, 420)).toBe(1);
        expect(pageIntent(-150, 0, 420)).toBe(0);
        // A flick back wins over the distance.
        expect(pageIntent(-300, 0.6, 420)).toBe(-1);
    });

    it('closes on a flick away or a long drag, not when the finger came back', () => {
        expect(dismissIntent(40, 0.9)).toBe(true);
        expect(dismissIntent(-40, -0.9)).toBe(true);
        expect(dismissIntent(150, 0)).toBe(true);
        expect(dismissIntent(150, -0.3)).toBe(false);
        expect(dismissIntent(60, 0.1)).toBe(false);
        expect(dismissIntent(40, -0.9)).toBe(false);
    });

    it('follows a closing drag, shrinking a little and fading the backdrop', () => {
        const start = dismissFollow(0, 0, 800);
        expect(start).toEqual({transform: {scale: 1, x: 0, y: 0}, backdrop: 1});
        const far = dismissFollow(10, 200, 800);
        expect(far.transform.x).toBe(10);
        expect(far.transform.y).toBe(200);
        expect(far.transform.scale).toBeLessThan(1);
        expect(far.backdrop).toBeLessThan(0.5);
        expect(dismissFollow(0, -200, 800).backdrop).toBe(far.backdrop);
    });

    it('maps the fitted picture onto its cropped thumbnail', () => {
        // A square 80 px thumbnail at (40, 100) of the 400×300 picture centred at (200, 400).
        const mapped = originTransform(
            {left: 40, top: 100, width: 80, height: 80},
            {x: 200, y: 400},
            {width: 400, height: 300},
            12,
        );
        expect(mapped?.transform.scale).toBeCloseTo(80 / 300);
        expect(mapped?.transform.x).toBe(80 - 200);
        expect(mapped?.transform.y).toBe(140 - 400);
        // The sides cropped as the thumbnail crops them: (400 − 300) / 2.
        expect(mapped?.clip.x).toBeCloseTo(50);
        expect(mapped?.clip.y).toBeCloseTo(0);
        expect(mapped?.clip.radius).toBeCloseTo(12 / (80 / 300));
        expect(
            originTransform(
                {left: 0, top: 0, width: 0, height: 0},
                {x: 0, y: 0},
                {width: 1, height: 1},
                0,
            ),
        ).toBeNull();
    });

    it('steps without wrapping', () => {
        expect(stepIndex(0, -1, 3)).toBe(0);
        expect(stepIndex(1, 1, 3)).toBe(2);
        expect(stepIndex(2, 1, 3)).toBe(2);
    });
});

describe('media motion', () => {
    it('springs to its target and rests there', () => {
        const values: number[] = [];
        const step = springProgress({response: 0.3, damping: 1}, 0, (value) => values.push(value));
        let frames = 0;
        while (step(16) && frames < 200) frames += 1;
        expect(values.at(-1)).toBe(1);
        expect(frames).toBeLessThan(60);
    });

    it('overshoots a little when underdamped', () => {
        let peak = 0;
        const step = springProgress({response: 0.4, damping: 0.6}, 0, (value) => {
            peak = Math.max(peak, value);
        });
        for (let frame = 0; frame < 200 && step(16); frame += 1);
        expect(peak).toBeGreaterThan(1);
    });

    it('glides, slows down and bounces back from an edge', () => {
        const free = new Glide(0, 1, -1000, 1000);
        for (let frame = 0; frame < 400 && free.step(16); frame += 1);
        expect(free.position).toBeGreaterThan(100);
        expect(free.position).toBeLessThanOrEqual(1000);
        const edge = new Glide(0, 2, -50, 50);
        let farthest = 0;
        for (let frame = 0; frame < 400 && edge.step(16); frame += 1)
            farthest = Math.max(farthest, edge.position);
        expect(farthest).toBeGreaterThan(50);
        expect(edge.position).toBe(50);
        // An axis the picture does not overflow stays.
        const fixed = new Glide(0, 3, 0, 0);
        expect(fixed.step(16)).toBe(false);
        expect(fixed.position).toBe(0);
    });

    it('measures a flick, and none when the finger stopped before lifting', () => {
        const tracker = new VelocityTracker();
        tracker.add(0, 0, 0);
        tracker.add(20, 5, 20);
        tracker.add(40, 10, 40);
        expect(tracker.velocity(40)).toEqual({x: 1, y: 0.25});
        expect(tracker.velocity(140)).toEqual({x: 0, y: 0});
    });
});
