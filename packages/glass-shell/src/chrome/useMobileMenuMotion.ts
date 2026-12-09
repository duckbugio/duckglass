import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {declareMotionProperties, syncNavigationPresentation} from '@duckbugio/glass-native';
import {hapticSelection} from '@duckbugio/glass-ui/haptics';
import {createSurfaceDriver} from '@duckbugio/glass-ui/internal';

const OPEN_TRANSFORM = 'translateX(min(360px, 80vw))';
const menuWidth = () => Math.min(360, innerWidth * 0.8);
const shellElement = () => document.querySelector<HTMLElement>('.dg-app-shell--mobile');
const menuElement = () => document.querySelector<HTMLElement>('.dg-mobile-menu');

/**
 * Mark the shell above the menu from the first frame. A `body:has(.dg-mobile-menu)`
 * rule restyled the whole document as the menu
 * mounted, and held the page still for frames while its native controls already moved. The page
 * stops taking input from that frame on, so a tap during the reveal reaches the drawer's backdrop.
 */
const REVEAL = 'data-menu-reveal';
const markShell = (shell: HTMLElement | null) => {
    if (shell && !shell.hasAttribute(REVEAL)) shell.setAttribute(REVEAL, '');
};
const progressOf = (offset: number) => Math.min(1, Math.max(0, offset / menuWidth()));
const MENU_PROGRESS = '--dg-menu-progress';
// Native glass of the menu is masked along with it, frame by frame.
declareMotionProperties(MENU_PROGRESS);
/** The pose of the current frame; null while the menu rests in its stylesheet pose. */
let menuProgress: number | null = null;
const menuLayer = (menu: HTMLElement) => menu.closest<HTMLElement>('.dg-drawer-backdrop') ?? menu;
const writeMenuPose = (menu: HTMLElement | null) => {
    if (!menu) return;
    const layer = menuLayer(menu);
    const revealed = layer.querySelector<HTMLElement>('[data-native-clip]');
    if (menuProgress === null) {
        layer.style.removeProperty(MENU_PROGRESS);
        revealed?.style.removeProperty('width');
    } else {
        layer.style.setProperty(MENU_PROGRESS, String(menuProgress));
        revealed?.style.setProperty('width', `${menuProgress * menuWidth()}px`);
    }
    // The mask of native glass moves with the page that uncovers it.
    syncNavigationPresentation();
};
/**
 * The menu settles in from a progress variable on its own layer. On the root
 * it would restyle the whole document on every frame of the reveal, and native
 * glass would wait for that before following the page. The menu mounts in a
 * portal while the page is already moving: its ref applies the current frame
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
/** One frame of the reveal: the workspace moves right and the menu behind it settles in. */
const paint = (offset: number) => {
    const progress = progressOf(offset);
    const shell = shellElement();
    markShell(shell);
    shell?.style.setProperty('transform', `translateX(${offset}px)`);
    paintMenu(progress);
};
const clear = () => {
    const shell = shellElement();
    shell?.removeAttribute(REVEAL);
    shell?.style.removeProperty('transform');
    clearMenu();
};
/** The open rest pose stays responsive to rotation; the menu returns to its stylesheet pose. */
const holdOpen = () => {
    const shell = shellElement();
    markShell(shell);
    shell?.style.setProperty('transform', OPEN_TRANSFORM);
    clearMenu();
};

/**
 * The global menu reveal. Tap, release and interruption all run on the requestAnimationFrame
 * clock of the finger, so native glass controls inside the workspace never trail the page.
 * Rest poses stay inline on the shell: no stylesheet transition ever moves native anchors.
 */
export const useMobileMenuMotion = () => {
    // `open` is the user's intent (gesture direction, aria-expanded); `present` keeps the
    // drawer mounted until the workspace has fully returned over it. `modal` makes it a modal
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

    // Keep the page over the menu through the closing frame. React removes the portal in the
    // commit for present=false; only then may the shell give up its covering layer.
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
