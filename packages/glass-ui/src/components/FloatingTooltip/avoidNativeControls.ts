type Point = {left: number; top: number};
type Size = {width: number; height: number};
type Bounds = Point & Size;

/** Keep help beside native siblings, whose paint order is above every web portal. */
export function avoidNativeControls(
    preferred: Point,
    size: Size,
    obstacles: Bounds[],
    viewport: Size,
): Point {
    const gap = 8;
    const clampX = (left: number) =>
        Math.max(gap, Math.min(left, viewport.width - size.width - gap));
    const clampY = (top: number) =>
        Math.max(gap, Math.min(top, viewport.height - size.height - gap));
    const origin = {left: clampX(preferred.left), top: clampY(preferred.top)};
    const overlaps = ({left, top}: Point) =>
        obstacles.some(
            (rect) =>
                left < rect.left + rect.width + gap &&
                left + size.width > rect.left - gap &&
                top < rect.top + rect.height + gap &&
                top + size.height > rect.top - gap,
        );
    if (!obstacles.length || !overlaps(origin)) return preferred;
    const xs = [origin.left, gap, clampX(viewport.width)];
    const ys = [origin.top, gap, clampY(viewport.height)];
    for (const rect of obstacles) {
        xs.push(clampX(rect.left - size.width - gap), clampX(rect.left + rect.width + gap));
        ys.push(clampY(rect.top - size.height - gap), clampY(rect.top + rect.height + gap));
    }
    let nearest: Point | undefined;
    let distance = Infinity;
    for (const left of new Set(xs)) {
        for (const top of new Set(ys)) {
            const point = {left, top};
            const offset = (left - origin.left) ** 2 + (top - origin.top) ** 2;
            if (offset < distance && !overlaps(point)) {
                nearest = point;
                distance = offset;
            }
        }
    }
    // If the viewport is physically full, the overlay policy still preserves readable help.
    return nearest ?? preferred;
}
