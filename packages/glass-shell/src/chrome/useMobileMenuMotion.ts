import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {declareMotionProperties, syncNavigationPresentation} from '@duckbugio/glass-native';
import {hapticSelection} from '@duckbugio/glass-ui/haptics';
import {createSurfaceDriver} from '@duckbugio/glass-ui/internal';

/** The distance a finger travels from closed to open. */
const menuWidth = () => Math.min(360, innerWidth * 0.8);
const shellElement = () => document.querySelector<HTMLElement>('.dg-app-shell--mobile');
const menuElement = () => document.querySelector<HTMLElement>('.dg-mobile-menu');

/**
 * Marks the shell under the menu from the first frame. A `body:has(.dg-mobile-menu)` rule
 * restyled the whole document as the menu mounted and stalled those frames. The page stops taking
 * input from that frame on, so a tap during the reveal reaches the drawer's backdrop. Its native
 * controls stand above every web layer: they fade as the menu comes (`data-native-fade`).
 */
const REVEAL = 'data-menu-reveal';
/** Where the page's native controls have gone and the menu's own begin to come. */
const HANDOVER = 0.45;
const coverShell = (progress: number) => {
    const shell = shellElement();
    if (!shell) return;
    const fade = Math.min(1, progress / HANDOVER);
    // Their web counterparts stand in under the blur only once the native ones have gone: the
    // two are never seen together.
    const reveal = fade === 1 ? 'covered' : '';
    if (shell.getAttribute(REVEAL) !== reveal) shell.setAttribute(REVEAL, reveal);
    shell.dataset.nativeFade = String(fade);
};
const progressOf = (offset: number) => Math.min(1, Math.max(0, offset / menuWidth()));
const MENU_PROGRESS = '--dg-menu-progress';
declareMotionProperties(MENU_PROGRESS);
/** The pose of the current frame; null while the menu rests in its stylesheet pose. */
let menuProgress: number | null = null;
const menuLayer = (menu: HTMLElement) => menu.closest<HTMLElement>('.dg-drawer-backdrop') ?? menu;
const writeMenuPose = (menu: HTMLElement | null) => {
    // Native controls take this frame's fade: the page's leave, the menu's own come in place.
    const edges = menu?.querySelectorAll<HTMLElement>(
        '.dg-mobile-menu__header, .dg-mobile-menu__footer',
    );
    edges?.forEach((edge) => {
        const {dataset} = edge;
        if (menuProgress === null) delete dataset.nativeFade;
        else dataset.nativeFade = String(Math.min(1, (1 - menuProgress) / (1 - HANDOVER)));
    });
    syncNavigationPresentation();
    if (!menu) return;
    const layer = menuLayer(menu);
    if (menuProgress === null) layer.style.removeProperty(MENU_PROGRESS);
    else layer.style.setProperty(MENU_PROGRESS, String(menuProgress));
};
/**
 * The menu settles in from a progress variable on its own layer. On the root
 * it would restyle the whole document on every frame of the reveal. The menu mounts in a
 * portal while the reveal is already under way: its ref applies the current frame
 * before the first paint, so it never shows the open pose first.
 */
export const syncMobileMenuPose = (menu: HTMLElement | null) => writeMenuPose(menu);
const paintMenu = (progress: number) => {
    menuProgress = progress;
    writeMenuPose(menuElement());
};
const clearMenu = () => {
    menuProgress = null;
    writeMenuPose(menuElement());
};
/** One frame of the reveal: the page stays in place and gives way to the menu over it. */
const paint = (offset: number) => {
    const progress = progressOf(offset);
    coverShell(progress);
    paintMenu(progress);
};
const clear = () => {
    const shell = shellElement();
    shell?.removeAttribute(REVEAL);
    delete shell?.dataset.nativeFade;
    clearMenu();
};
/** The open rest pose is the stylesheet's own. */
const holdOpen = () => {
    coverShell(1);
    clearMenu();
};

/**
 * The global menu reveal. Tap, release and interruption all run on the requestAnimationFrame
 * clock of the finger, so the page's native controls fade in step with the menu.
 */
export const useMobileMenuMotion = () => {
    // `open` is the user's intent (gesture direction, aria-expanded); `present` keeps the
    // drawer mounted until it has fully gone. `modal` makes it a modal
    // layer (inert background, scroll lock, focus) once it rests open, and keeps it so until it
    // leaves: switched on under a moving finger, that restyle of the whole page stalled frames.
    const [open, setOpen] = useState(false);
    const [present, setPresent] = useState(false);
    const [modal, setModal] = useState(false);
    const openRef = useRef(open);
    openRef.current = open;
    const [driver] = useState(() => createSurfaceDriver({surface: shellElement, paint, clear}));
    const restingOpen = useRef(false);
    const committed = useRef(false);
    const pendingHaptic = useRef(false);
    const leaveRest = () => {
        if (restingOpen.current) driver.rest(menuWidth());
        restingOpen.current = false;
    };

    const settle = (complete: boolean, velocity: number) => {
        const width = menuWidth();
        if (complete) setPresent(true);
        leaveRest();
        driver.animate(complete ? width : 0, {
            velocity,
            max: width,
            onSettle: () => {
                if (complete) {
                    restingOpen.current = true;
                    driver.rest(width, true);
                    holdOpen();
                    setModal(true);
                    if (pendingHaptic.current) hapticSelection();
                } else {
                    setPresent(false);
                    setModal(false);
                }
                pendingHaptic.current = false;
            },
        });
    };

    const finish = (complete: boolean) => {
        const velocity = driver.release();
        pendingHaptic.current = complete && !committed.current;
        committed.current = complete;
        setOpen(complete);
        settle(complete, velocity);
    };

    const progress = (next: number) => {
        const width = menuWidth();
        if (!driver.dragging) {
            // A finger catches an in-flight reveal where it is instead of jumping to a rest pose.
            leaveRest();
            pendingHaptic.current = false;
            setOpen(true);
            setPresent(true);
        }
        driver.track(next, openRef.current ? width : 0, width);
    };

    // React removes the portal in the commit for present=false; only then may the page take input
    // again.
    useLayoutEffect(() => {
        if (!present) driver.restore();
    }, [driver, present]);

    useEffect(
        () => () => {
            driver.stop();
            driver.release();
            driver.restore();
        },
        [],
    );

    return {open, present, modal, progress, finish};
};
