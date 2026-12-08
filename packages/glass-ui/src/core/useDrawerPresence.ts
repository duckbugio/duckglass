import {useEffect, useState} from 'react';

const DRAWER_TRANSITION_MS = 420;

export const useDrawerPresence = (open: boolean, exitDuration = DRAWER_TRANSITION_MS) => {
    const [mounted, setMounted] = useState(open);
    const [entered, setEntered] = useState(false);

    useEffect(() => {
        if (open) {
            setMounted(true);
            let frame = window.requestAnimationFrame(() => {
                frame = window.requestAnimationFrame(() => setEntered(true));
            });
            return () => window.cancelAnimationFrame(frame);
        }
        setEntered(false);
        const timer = window.setTimeout(() => setMounted(false), exitDuration);
        return () => window.clearTimeout(timer);
    }, [open, exitDuration]);

    // A zero-duration exit must remove the portal in the same commit as open=false. Keeping it
    // for the effect's timer exposes it for a frame after its covering page has returned.
    return {mounted: exitDuration === 0 && !open ? false : mounted, entered};
};
