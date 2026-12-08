import {type ReactNode, useContext, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
    NativeSemanticActionGroupContext,
    NativeSemanticSurfaceContext,
    createNativeSemanticSurface,
    useNativeSemanticSurface,
} from '../native/nativeSemanticSurface';
import {MobileToolbarScopeContext, useSideBarToolbarTarget} from '../layout/toolbarContext';
import {useNativeGlassId} from '../native/useNativeGlassId';
import {detectPlatform} from '../platform/platform';
import './HeaderActionGroup.scss';

function ActionGroup({children}: {children: ReactNode}) {
    const parent = useContext(NativeSemanticSurfaceContext);
    const anchor = useRef<HTMLDivElement>(null);
    const [surface] = useState(() => createNativeSemanticSurface('buttons'));
    const id = useNativeGlassId();
    const inHeader = parent?.presentation === 'header' && detectPlatform() !== 'macos';
    const active = useNativeSemanticSurface(anchor, surface, id, undefined, !inHeader);
    return (
        <div
            ref={anchor}
            className="dg-header-action-group"
            data-native-semantic-surface={inHeader ? undefined : 'buttons'}
            data-native-glass-active={active ? true : undefined}
        >
            <NativeSemanticSurfaceContext value={inHeader ? parent : surface}>
                <NativeSemanticActionGroupContext value={id}>
                    {children}
                </NativeSemanticActionGroupContext>
            </NativeSemanticSurfaceContext>
        </div>
    );
}

/**
 * Related secondary actions share material, while each remains an independent control.
 * In a foldable's vertical bar the whole group moves, so its capsule stays one.
 */
export function HeaderActionGroup({children}: {children: ReactNode}) {
    const sideBar = useSideBarToolbarTarget();
    if (!sideBar) return <ActionGroup>{children}</ActionGroup>;
    return createPortal(
        <MobileToolbarScopeContext value={false}>
            <NativeSemanticSurfaceContext value={null}>
                <ActionGroup>{children}</ActionGroup>
            </NativeSemanticSurfaceContext>
        </MobileToolbarScopeContext>,
        sideBar,
    );
}
