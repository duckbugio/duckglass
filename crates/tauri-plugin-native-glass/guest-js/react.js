import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {mountNavigation} from './api.js';

const useGeometryEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Keep the fallback mounted for measurement; consumers make it inert/hidden only after native acknowledgement. */
export function useNativeNavigation(anchor, options, enabled = true) {
    const [active, setActive] = useState(false);
    const controller = useRef();
    const latest = useRef(options);
    latest.current = options;
    useGeometryEffect(() => {
        if (!enabled || !anchor.current) return;
        const instance = mountNavigation(anchor.current, {
            ...latest.current,
            onActiveChange: setActive,
        });
        controller.current = instance;
        return () => {
            controller.current = undefined;
            void instance.dispose();
        };
    }, [enabled, anchor, options.id]);
    useGeometryEffect(
        () => controller.current?.update({...options, onActiveChange: setActive}),
        [options],
    );
    return active;
}
