import type {NavigationItem} from '@duckbugio/glass-native';
import {useMediaQuery} from '@duckbugio/glass-ui';
import {detectPlatform, isTauriShell} from '@duckbugio/glass-ui/platform';
import {useEffect, useState} from 'react';
import type {NavItem} from '../manifest/nav';

type Animations = Record<string, NavigationItem['animation']>;
const noAnimations: Animations = {};

/** The native tab frames of the sections that have an `iconAnimation.native`, loaded one by one. */
export function useNativeTabAnimations(items: NavItem[]) {
    const [animations, setAnimations] = useState<Animations>({});
    const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
    const animated = items.filter((item) => item.iconAnimation?.native);
    const key = animated.map((item) => item.id).join(',');
    useEffect(() => {
        if (!isTauriShell() || detectPlatform() !== 'ios' || reducedMotion || !key)
            return undefined;
        let cancelled = false;
        const load = async () => {
            for (const item of animated) {
                if (cancelled) return;
                await new Promise(requestAnimationFrame);
                const animation = await item.iconAnimation?.native?.().catch(() => undefined);
                if (!cancelled && animation)
                    setAnimations((current) => ({...current, [item.id]: animation}));
            }
        };
        load().catch(() => undefined);
        return () => {
            cancelled = true;
        };
        // `key` names the animated items; the array itself is rebuilt on every render.
    }, [key, reducedMotion]);
    return reducedMotion ? noAnimations : animations;
}
