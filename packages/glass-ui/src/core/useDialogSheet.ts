import {type RefObject, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {declareMotionProperties, syncNavigationPresentation} from '@duckbugio/glass-native';
import {
    LAYER_SPRING_RESPONSE,
    type SpringHandle,
    animateSpring,
    createVelocityTracker,
    prefersReducedMotion,
} from '../lib/motion/surfaceMotion';
import {createSheetExpansion} from './sheetExpansion';
import {SHEET_PROGRESS_PROPERTY} from './overlayPresentation';

/** Movement that decides between a pull on the sheet and a tap or a sideways pan. */
const SLOP_PX = 8;
/** A pull past this share of the sheet's travel dismisses it on release. */
const DISMISS_SHARE = 0.3;
/** A downward flick faster than this dismisses it whatever the distance. */
const DISMISS_VELOCITY_PX_S = 700;
// Written every frame above the sheet's native close control: it only moves it.
declareMotionProperties(SHEET_PROGRESS_PROPERTY);

/** A pull past the resting pose meets resistance, as an over-scrolled sheet does. */
const rubberBand = (distance: number) => -(distance * 0.4 * 64) / (64 + distance * 0.4);

/** The nearest element between `target` and `surface` that scrolls vertically and has room to. */
const scrollerOf = (target: EventTarget | null, surface: HTMLElement) => {
    const element = (target as Node | null)?.nodeType === 1 ? (target as Element) : null;
    if (element?.closest('.dg-dialog__header')) return null;
    for (let node = element; node; node = node.parentElement) {
        const overflow = (node.ownerDocument.defaultView ?? window).getComputedStyle(
            node,
        ).overflowY;
        if (
            ['auto', 'scroll'].includes(overflow) &&
            node.namespaceURI === 'http://www.w3.org/1999/xhtml' &&
            node.scrollHeight > node.clientHeight + 1
        )
            return node as HTMLElement;
        if (node === surface) break;
    }
    return null;
};

type Sheet = {
    surface: HTMLElement;
    backdrop: HTMLElement;
};

const sheetOf = (dialog: HTMLElement | null): Sheet | null => {
    const surface = dialog?.parentElement;
    const backdrop = surface?.parentElement;
    return surface && backdrop ? {surface, backdrop} : null;
};

/** How far down the sheet travels to leave the screen entirely. */
const travelOf = ({surface}: Sheet, offset: number) =>
    Math.max(
        1,
        (surface.ownerDocument.defaultView ?? window).innerHeight -
            surface.getBoundingClientRect().top +
            offset,
    );

const paint = ({surface, backdrop}: Sheet, offset: number, travel: number) => {
    // The stylesheet pins dialog transforms with !important for desktop placement.
    surface.style.setProperty('transform', `translateY(${offset}px)`, 'important');
    backdrop.style.setProperty(
        SHEET_PROGRESS_PROPERTY,
        String(Math.min(1, Math.max(0, 1 - offset / travel))),
    );
    if (surface.hasAttribute('data-native-glass-sheet')) syncNavigationPresentation();
};

const clear = ({surface, backdrop}: Sheet) => {
    surface.style.removeProperty('transform');
    backdrop.style.removeProperty(SHEET_PROGRESS_PROPERTY);
};

/**
 * A phone dialog as an iOS sheet: it rises from the bottom edge on a spring, follows a finger
 * pulling its header or content already scrolled to the top, and on
 * release either springs back or, past a third of its travel or after a downward flick, slides
 * away and closes. Closing by any other means (a button, the
 * backdrop, Escape) slides it away first. It runs on the frame clock, so native controls inside
 * follow it. Off phones, and with reduced motion, the dialog appears and leaves in place.
 */
type DialogSheetOptions = {
    open: boolean;
    enabled: boolean;
    elasticEntrance: boolean;
    expandable?: boolean;
    dismissible: boolean;
    controlled?: boolean;
    onDismiss: () => void;
    dialogRef: RefObject<HTMLElement | null>;
};

function useSheetMotionDriver(elasticEntrance: boolean) {
    const spring = useRef<SpringHandle | null>(null);
    const offset = useRef(0);
    const stop = () => {
        spring.current?.cancel();
        spring.current = null;
    };
    const slide: SheetMotion['slide'] = (sheet, to, velocity, onSettle, entrance) => {
        stop();
        const travel = travelOf(sheet, offset.current);
        if (prefersReducedMotion()) {
            offset.current = to;
            paint(sheet, to, travel);
            if (to === 0) clear(sheet);
            onSettle?.();
            return;
        }
        const handle = animateSpring({
            from: offset.current,
            to,
            velocity,
            response: LAYER_SPRING_RESPONSE,
            dampingRatio: to === 0 && (!entrance || elasticEntrance) ? 0.8 : 1,
            min: -Infinity,
            max: travel,
            onFrame: (value) => {
                offset.current = value;
                paint(sheet, value, travel);
            },
            onSettle: () => {
                spring.current = null;
                if (to === 0) clear(sheet);
                onSettle?.();
            },
        });
        spring.current = handle.settled ? null : handle;
    };
    const motion = useRef<SheetMotion>({stop, slide, offset: () => 0, place: () => undefined});
    motion.current = {
        stop,
        slide,
        offset: () => offset.current,
        place: (sheet, value) => {
            const travel = travelOf(sheet, offset.current);
            offset.current = value;
            paint(sheet, value, travel);
        },
    };
    return {spring, offset, motion, slide, stop};
}

export function useDialogSheet(options: DialogSheetOptions) {
    const {
        open,
        enabled,
        elasticEntrance,
        dismissible,
        controlled = false,
        onDismiss,
        dialogRef,
        expandable = false,
    } = options;
    const [mounted, setMounted] = useState(open);
    const animated = enabled && !prefersReducedMotion();
    // Shown at once; kept while it slides away.
    if (open && !mounted) setMounted(true);
    if (!open && mounted && !animated) setMounted(false);
    const {spring, offset, motion, slide, stop} = useSheetMotionDriver(elasticEntrance);
    const latest = useRef({open, dismissible, controlled, onDismiss});
    latest.current = {open, dismissible, controlled, onDismiss};
    // A breakpoint change returns ownership of placement to the desktop layout.
    useLayoutEffect(() => {
        if (enabled) return;
        stop();
        offset.current = 0;
        const sheet = sheetOf(dialogRef.current);
        if (sheet) clear(sheet);
    }, [enabled]);
    // A hidden sheet has no translated surface to resume from on its next mount.
    useLayoutEffect(() => {
        if (!mounted) offset.current = 0;
    }, [mounted]);
    // Rise from below the bottom edge before the first frame shows the dialog in place; a sheet
    // reopened while it leaves turns back from where it is.
    useLayoutEffect(() => {
        const sheet = sheetOf(dialogRef.current);
        if (!open || !mounted || !animated || !sheet) return;
        if (!spring.current) motion.current.place(sheet, travelOf(sheet, offset.current));
        slide(sheet, 0, spring.current?.sample().velocity ?? 0, undefined, true);
    }, [open, mounted, animated]);
    // Leave downwards, then unmount.
    useLayoutEffect(() => {
        if (open || !mounted) return;
        const sheet = sheetOf(dialogRef.current);
        if (!sheet) {
            setMounted(false);
            return;
        }
        slide(sheet, travelOf(sheet, offset.current), spring.current?.sample().velocity ?? 0, () =>
            setMounted(false),
        );
    }, [open, mounted]);
    useSheetDrag(mounted && enabled, open, dialogRef, motion, latest, expandable);
    useEffect(() => stop, []);
    return mounted;
}

type SheetMotion = {
    stop: () => void;
    slide: (
        sheet: Sheet,
        to: number,
        velocity: number,
        onSettle?: () => void,
        entrance?: boolean,
    ) => void;
    offset: () => number;
    place: (sheet: Sheet, value: number) => void;
};
type Dismissal = {
    readonly current: {
        open: boolean;
        dismissible: boolean;
        controlled: boolean;
        onDismiss: () => void;
    };
};

type SheetContact = {
    touches: ArrayLike<{clientX: number; clientY: number}>;
    target: EventTarget | null;
    preventDefault: () => void;
};

const finishDismissal = (
    sheet: Sheet,
    motion: SheetMotion,
    dismissal: Dismissal['current'],
    velocity: number,
    cancelled: boolean,
) => {
    const {dismissible, controlled, onDismiss} = dismissal;
    const offset = motion.offset();
    const travel = travelOf(sheet, offset);
    if (
        !cancelled &&
        dismissible &&
        offset > 0 &&
        (offset > travel * DISMISS_SHARE || velocity > DISMISS_VELOCITY_PX_S)
    ) {
        if (controlled) {
            motion.slide(sheet, 0, velocity);
            onDismiss();
        } else motion.slide(sheet, travel, Math.max(velocity, 0), onDismiss);
    } else motion.slide(sheet, 0, velocity);
};

const scrollOwnsGesture = (scroller: HTMLElement | null, dy: number, canExpand: boolean) =>
    scroller && (scroller.scrollTop > 0 || (dy < 0 && !canExpand));

/** Touch handlers for an open sheet: a downward pull follows the finger, the release decides. */
const createSheetDrag = (
    sheet: Sheet,
    motion: {readonly current: SheetMotion},
    latest: Dismissal,
    expansion?: ReturnType<typeof createSheetExpansion>,
) => {
    const tracker = createVelocityTracker();
    let touch: {x: number; y: number; base: number; scroller: HTMLElement | null} | null = null;
    let dragging = false;
    let expanding = false;
    let expansionBase = 0;
    const start = (event: SheetContact) => {
        if (!latest.current.open) return;
        const point = event.touches.length === 1 ? event.touches[0] : undefined;
        dragging = false;
        expanding = false;
        touch = point
            ? {
                  x: point.clientX,
                  y: point.clientY,
                  base: motion.current.offset(),
                  scroller: scrollerOf(event.target, sheet.surface),
              }
            : null;
    };
    const move = (event: SheetContact) => {
        if (!touch) return;
        const point = event.touches[0];
        const dx = point.clientX - touch.x;
        const dy = point.clientY - touch.y;
        if (!dragging) {
            if (Math.abs(dx) < SLOP_PX && Math.abs(dy) < SLOP_PX) return;
            // Scrollable content owns upward gestures; the header and short content can stretch
            // past the resting pose. Downward gestures yield until content reaches its top.
            if (
                Math.abs(dx) > Math.abs(dy) ||
                scrollOwnsGesture(touch.scroller, dy, Boolean(expansion && !expansion.active()))
            ) {
                touch = null;
                return;
            }
            dragging = true;
            motion.current.stop();
            expanding = Boolean(expansion && (dy < 0 || expansion.active()));
            if (expanding && expansion) expansionBase = expansion.begin();
            tracker.reset();
            // Keep the original contact: WebKit may coalesce a quick swipe into one move.
            touch = {...touch, base: motion.current.offset()};
        }
        event.preventDefault();
        if (expanding && expansion) {
            const next = Math.max(0, expansionBase - (point.clientY - touch.y));
            tracker.add(next, performance.now());
            expansion.place(next);
            return;
        }
        const raw = touch.base + point.clientY - touch.y;
        const next = raw < 0 ? rubberBand(-raw) : raw;
        tracker.add(next, performance.now());
        motion.current.place(sheet, next);
    };
    const end = (event: {type: string}) => {
        const released = dragging;
        dragging = false;
        touch = null;
        if (!released) return;
        const velocity = tracker.velocity(performance.now()) ?? 0;
        if (expanding && expansion) {
            expansion.settle(velocity, event.type === 'touchcancel');
            return;
        }
        finishDismissal(
            sheet,
            motion.current,
            latest.current,
            velocity,
            event.type === 'touchcancel',
        );
    };
    return {start, move, end};
};

/** Attaches the sheet's touch handlers while it is open and motion is allowed. */
function useSheetDrag(
    enabled: boolean,
    open: boolean,
    dialogRef: RefObject<HTMLElement | null>,
    motion: {readonly current: SheetMotion},
    latest: Dismissal,
    expandable: boolean,
) {
    const expansionRef = useRef<ReturnType<typeof createSheetExpansion> | undefined>(undefined);
    useEffect(() => {
        if (!open) expansionRef.current?.stop();
    }, [open]);
    useEffect(() => {
        const sheet = sheetOf(dialogRef.current);
        if (!enabled || !sheet) return undefined;
        const expansion = expandable
            ? createSheetExpansion(sheet.surface, sheet.backdrop, () => latest.current.open)
            : undefined;
        expansionRef.current = expansion;
        const {start, move, end} = createSheetDrag(sheet, motion, latest, expansion);
        const {surface} = sheet;
        surface.addEventListener('touchstart', start, {passive: true});
        surface.addEventListener('touchmove', move, {passive: false});
        surface.addEventListener('touchend', end);
        surface.addEventListener('touchcancel', end);
        return () => {
            expansion?.dispose();
            expansionRef.current = undefined;
            surface.removeEventListener('touchstart', start);
            surface.removeEventListener('touchmove', move);
            surface.removeEventListener('touchend', end);
            surface.removeEventListener('touchcancel', end);
        };
    }, [enabled, dialogRef, motion, latest, expandable]);
}
