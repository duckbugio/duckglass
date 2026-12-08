import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {animateSpring, createVelocityTracker} from './surfaceMotion';

beforeEach(() => {
    vi.useFakeTimers({toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance']});
});
afterEach(() => {
    vi.useRealTimers();
});

describe('animateSpring', () => {
    it('applies the first value synchronously and settles exactly on the target', () => {
        const frames: number[] = [];
        const onSettle = vi.fn();
        const spring = animateSpring({from: 0, to: 300, onFrame: (v) => frames.push(v), onSettle});
        expect(frames).toEqual([0]);
        vi.advanceTimersByTime(100);
        expect(frames.at(-1)).toBeGreaterThan(100);
        expect(frames.at(-1)).toBeLessThan(300);
        vi.advanceTimersByTime(1000);
        expect(onSettle).toHaveBeenCalledOnce();
        expect(spring.settled).toBe(true);
        expect(frames.at(-1)).toBe(300);
        // Motion is monotonic: a critically damped spring never overshoots from rest.
        expect(frames).toEqual([...frames].sort((a, b) => a - b));
    });

    it('stops on the target instead of overshooting a fast release', () => {
        const frames: number[] = [];
        animateSpring({
            from: 250,
            to: 300,
            velocity: 5000,
            max: 300,
            onFrame: (v) => frames.push(v),
        });
        vi.advanceTimersByTime(1000);
        expect(Math.max(...frames)).toBe(300);
        expect(frames.at(-1)).toBe(300);
    });

    it('keeps an initial velocity away from the target inside its bounds', () => {
        const frames: number[] = [];
        animateSpring({
            from: 20,
            to: 0,
            velocity: 3000,
            min: 0,
            max: 40,
            onFrame: (v) => frames.push(v),
        });
        vi.advanceTimersByTime(1000);
        expect(Math.max(...frames)).toBe(40);
        expect(frames.at(-1)).toBe(0);
    });

    it('reports its live value for an interrupting gesture and stops on cancel', () => {
        const onFrame = vi.fn();
        const onSettle = vi.fn();
        const spring = animateSpring({from: 300, to: 0, onFrame, onSettle});
        vi.advanceTimersByTime(64);
        const {value, velocity} = spring.sample();
        expect(value).toBeGreaterThan(0);
        expect(value).toBeLessThan(300);
        expect(velocity).toBeLessThan(0);
        spring.cancel();
        const calls = onFrame.mock.calls.length;
        vi.advanceTimersByTime(1000);
        expect(onFrame).toHaveBeenCalledTimes(calls);
        expect(onSettle).not.toHaveBeenCalled();
    });

    it('moves on every frame even when the frame timestamp lags or repeats', () => {
        vi.useRealTimers();
        vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'performance']});
        // A loaded browser can hand every callback the same stale frame time.
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
            setTimeout(() => callback(0), 16),
        );
        vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
        const frames: number[] = [];
        animateSpring({from: 400, to: 0, onFrame: (v) => frames.push(v)});
        vi.advanceTimersByTime(16 * 6);
        expect(frames).toHaveLength(7);
        for (let index = 1; index < frames.length; index++)
            expect(frames[index]).toBeLessThan(frames[index - 1]);
        vi.unstubAllGlobals();
    });

    it('starts its clock on the first frame instead of skipping ahead after a busy main thread', () => {
        vi.useRealTimers();
        vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'performance']});
        // Mounting a heavy sheet keeps the main thread busy for 80ms before the first frame.
        let delay = 80;
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
            const id = setTimeout(() => callback(performance.now()), delay);
            delay = 16;
            return id;
        });
        vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
        const frames: number[] = [];
        animateSpring({
            from: 400,
            to: 0,
            response: (2 * Math.PI) / 24,
            onFrame: (v) => frames.push(v),
        });
        vi.advanceTimersByTime(80);
        // One 16.7ms frame of the 420ms layer spring, not 80ms of skipped motion.
        expect(frames[1]).toBeLessThan(400);
        expect(frames[1]).toBeGreaterThan(400 * 0.9);
        vi.unstubAllGlobals();
    });

    it('slows for a stalled frame mid-motion instead of jumping ahead', () => {
        vi.useRealTimers();
        vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout', 'performance']});
        // The third frame arrives 80ms late: the pushed screen's native controls are mounting.
        const delays = [16, 16, 80];
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
            setTimeout(() => callback(performance.now()), delays.shift() ?? 16),
        );
        vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
        const omega = 24;
        const pose = (ms: number) =>
            400 * (1 + (omega * ms) / 1000) * Math.exp((-omega * ms) / 1000);
        const frames: number[] = [];
        animateSpring({
            from: 400,
            to: 0,
            response: (2 * Math.PI) / omega,
            onFrame: (v) => frames.push(v),
        });
        vi.advanceTimersByTime(16 + 16 + 80);
        // Two frames of motion, then at most 25ms more for the stalled one, not 80ms.
        expect(frames).toHaveLength(4);
        expect(frames[3]).toBeCloseTo(pose(1000 / 60 + 16 + 25), 6);
        expect(frames[3]).toBeGreaterThan(pose(1000 / 60 + 16 + 80));
        vi.unstubAllGlobals();
    });

    it('settles immediately when already at rest', () => {
        const onFrame = vi.fn();
        const onSettle = vi.fn();
        animateSpring({from: 0, to: 0, onFrame, onSettle});
        expect(onFrame).toHaveBeenCalledExactlyOnceWith(0);
        expect(onSettle).toHaveBeenCalledOnce();
    });
});

describe('createVelocityTracker', () => {
    it('measures only the latest motion before release', () => {
        const tracker = createVelocityTracker();
        tracker.add(0, 0);
        tracker.add(200, 400);
        tracker.add(220, 450);
        tracker.add(260, 500);
        // 60px in the last 100ms, not the 260px / 500ms average.
        expect(tracker.velocity(500)).toBeCloseTo(600);
    });

    it('reports zero after the finger rested and null when time did not advance', () => {
        const tracker = createVelocityTracker();
        tracker.add(0, 0);
        tracker.add(100, 50);
        expect(tracker.velocity(300)).toBe(0);
        tracker.reset();
        tracker.add(0, 10);
        tracker.add(100, 10);
        expect(tracker.velocity(10)).toBeNull();
    });

    it('reports a reversal as a negative velocity', () => {
        const tracker = createVelocityTracker();
        tracker.add(100, 0);
        tracker.add(180, 60);
        tracker.add(150, 100);
        tracker.add(120, 140);
        expect(tracker.velocity(140)).toBeLessThan(0);
    });
});
