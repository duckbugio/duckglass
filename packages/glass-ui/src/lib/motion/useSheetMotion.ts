import {syncNavigationPresentation} from '@duckbugio/glass-native';
import {useEffect, useLayoutEffect, useRef} from 'react';
import {
    LAYER_SPRING_RESPONSE,
    type SpringHandle,
    animateSpring,
    prefersReducedMotion,
} from './surfaceMotion';

const seconds = (duration = '') =>
    duration.trim().endsWith('ms')
        ? Number.parseFloat(duration) / 1000
        : Number.parseFloat(duration);

/**
 * Travel of a sheet whose stylesheet closed pose is `translateY(100%)` with a `transform`
 * transition. Surfaces that override it (the left menu) or fade under reduced motion return 0.
 */
const sheetTravel = (surface: HTMLElement) => {
    const style = getComputedStyle(surface);
    const durations = style.transitionDuration.split(',');
    // Every element reports `all 0s` by default; only a timed transform transition is a sheet.
    const moves = style.transitionProperty
        .split(',')
        .some(
            (name, index) =>
                ['transform', 'all'].includes(name.trim()) &&
                seconds(durations[index % durations.length]) > 0,
        );
    return moves ? surface.offsetHeight : 0;
};

/**
 * Run a sheet's enter/exit translation on the frame clock instead of a compositor transition,
 * so native glass controls inside the sheet move with it. The stylesheet keeps the rest poses
 * and the reduced-motion fade; the spring matches the layer's former `linear()` curve.
 * Without native glass (`enabled` false) nothing has to follow the sheet, so the smoother
 * compositor transition stays in charge, exactly as on the web.
 */
export function useSheetMotion(
    getSurface: () => HTMLElement | null,
    entered: boolean,
    enabled: boolean,
) {
    const spring = useRef<SpringHandle | null>(null);
    const element = useRef<HTMLElement | null>(null);
    const travel = useRef(0);
    const stop = () => {
        spring.current?.cancel();
        spring.current = null;
    };
    /** Glass turned off mid-flight: hand the pose back to the stylesheet. */
    const yieldToStylesheet = (surface: HTMLElement | null) => {
        if (!spring.current) return;
        stop();
        surface?.style.removeProperty('transform');
        surface?.style.removeProperty('transition');
    };
    const run = (surface: HTMLElement, distance: number) => {
        const from = spring.current?.sample().value ?? (entered ? distance : 0);
        stop();
        surface.style.setProperty('transition', 'none');
        const handle: SpringHandle = animateSpring({
            from,
            to: entered ? 0 : distance,
            response: LAYER_SPRING_RESPONSE,
            min: 0,
            max: distance,
            onFrame: (value) => {
                if (!surface.hasAttribute('data-navigation-dragging')) {
                    surface.style.setProperty('transform', `translateY(${value}px)`);
                    syncNavigationPresentation();
                    return;
                }
                // A Back swipe that starts during the entrance owns the transform from now on.
                handle.cancel();
                spring.current = null;
                surface.style.removeProperty('transition');
            },
            onSettle: () => {
                spring.current = null;
                surface.style.removeProperty('transform');
                surface.style.removeProperty('transition');
                syncNavigationPresentation();
            },
        });
        spring.current = handle.settled ? null : handle;
    };
    useLayoutEffect(() => {
        const surface = getSurface();
        if (surface !== element.current) {
            // A remounted sheet starts from its own closed pose.
            stop();
            element.current = surface;
            travel.current = 0;
        }
        if (!enabled) {
            yieldToStylesheet(surface);
            return;
        }
        if (!surface || prefersReducedMotion()) return;
        if (entered && !spring.current) travel.current = sheetTravel(surface);
        // A Back swipe owns the surface transform from its first frame.
        if (travel.current && !surface.hasAttribute('data-navigation-dragging'))
            run(surface, travel.current);
    }, [entered, enabled]);
    useEffect(() => stop, []);
}
