import {type ReactNode, useLayoutEffect, useRef} from 'react';
import {createPortal} from 'react-dom';
import {NativeGlassPassiveContext} from '../native/NativeGlassScrollContent';
import './BackUnderlay.scss';

/**
 * The parent page drawn under the current one for the shell's Back swipe. `onEnter` runs
 * when it mounts (the shell starts its entering transition there).
 */
export function BackUnderlay({children, onEnter}: {children: ReactNode; onEnter?: () => void}) {
    const enter = useRef(onEnter);
    useLayoutEffect(() => {
        const shell = document.querySelector('.dg-app-shell--mobile:not([data-back-underlay] *)');
        shell?.setAttribute('data-back-underlay-host', '');
        enter.current?.();
        return () => shell?.removeAttribute('data-back-underlay-host');
    }, []);
    return createPortal(
        <div
            className="dg-back-underlay"
            data-back-underlay
            data-native-clip
            aria-hidden="true"
            inert
        >
            <div className="dg-back-underlay__stage" data-back-underlay-stage>
                <NativeGlassPassiveContext value>{children}</NativeGlassPassiveContext>
            </div>
        </div>,
        document.body,
    );
}
