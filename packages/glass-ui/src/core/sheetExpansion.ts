import {declareMotionProperties, syncNavigationPresentation} from '@duckbugio/glass-native';
import {
    LAYER_SPRING_RESPONSE,
    type SpringHandle,
    animateSpring,
    prefersReducedMotion,
} from '../lib/motion/surfaceMotion';

declareMotionProperties('--dg-sheet-layer-inset', '--dg-sheet-radius', '--dg-sheet-height');

const paintExpansion = (
    surface: HTMLElement,
    backdrop: HTMLElement,
    value: number,
    range: number,
    compactHeight: number,
) => {
    const progress = Math.min(1, Math.max(0, value / range));
    // Height overshoot is bounded; only the header's free edge meets rubber-band resistance.
    const overshoot = Math.max(0, value - range);
    const resistance = (overshoot * 0.4 * 64) / (64 + overshoot * 0.4);
    backdrop.style.setProperty('--dg-sheet-layer-inset', `${10 * (1 - progress)}px`);
    backdrop.style.setProperty('--dg-sheet-radius', `${50 - 12 * progress}px`);
    backdrop.style.setProperty(
        '--dg-sheet-height',
        `${compactHeight + Math.min(range, Math.max(0, value))}px`,
    );
    surface.style.setProperty('transform', `translateY(${-resistance}px)`, 'important');
    if (surface.hasAttribute('data-native-glass-sheet')) syncNavigationPresentation();
};

const availableHeight = (backdrop: HTMLElement) => {
    const owner = backdrop.ownerDocument.defaultView ?? window;
    const top = parseFloat(owner.getComputedStyle(backdrop).paddingTop) || 10;
    return (owner.visualViewport?.height ?? owner.innerHeight) - top;
};

const clearExpansion = (backdrop: HTMLElement) => {
    for (const name of ['--dg-sheet-layer-inset', '--dg-sheet-radius', '--dg-sheet-height'])
        backdrop.style.removeProperty(name);
};

/** Geometry only: the same live surface and native material survive both detents. */
export function createSheetExpansion(
    surface: HTMLElement,
    backdrop: HTMLElement,
    isOpen: () => boolean,
) {
    let position = 0;
    let compactHeight = 0;
    let naturalHeight = 0;
    let range = 0;
    let spring: SpringHandle | undefined;
    let expanded = false;
    const stop = () => spring?.cancel();
    const measure = () => {
        const available = availableHeight(backdrop);
        if (!naturalHeight) naturalHeight = surface.getBoundingClientRect().height;
        compactHeight = Math.max(0, Math.min(naturalHeight, available - 20));
        range = Math.max(20, available - compactHeight);
    };
    const paint = (value: number) => {
        position = value;
        paintExpansion(surface, backdrop, value, range, compactHeight);
    };
    const resize = () => {
        // A viewport change must not seize the transform during entrance or dismissal.
        if (!naturalHeight || !isOpen()) return;
        stop();
        measure();
        paint(expanded ? range : 0);
    };
    const owner = surface.ownerDocument.defaultView ?? window;
    owner.addEventListener('resize', resize);
    owner.visualViewport?.addEventListener('resize', resize);
    return {
        active: () => position > 0,
        begin: () => {
            stop();
            measure();
            return position;
        },
        place: paint,
        settle: (velocity: number, cancelled: boolean) => {
            const target = cancelled
                ? expanded
                : velocity > 500 || (velocity >= -500 && position > range / 2);
            expanded = target;
            stop();
            const finish = () => {
                surface.style.removeProperty('transform');
                if (!target) {
                    backdrop.style.removeProperty('--dg-sheet-height');
                    naturalHeight = 0;
                }
            };
            if (prefersReducedMotion()) {
                paint(target ? range : 0);
                finish();
                return;
            }
            spring = animateSpring({
                from: position,
                to: target ? range : 0,
                velocity,
                response: LAYER_SPRING_RESPONSE,
                dampingRatio: 0.82,
                min: 0,
                max: range + 64,
                onFrame: paint,
                onSettle: finish,
            });
        },
        stop,
        dispose: () => {
            stop();
            clearExpansion(backdrop);
            owner.removeEventListener('resize', resize);
            owner.visualViewport?.removeEventListener('resize', resize);
        },
    };
}
