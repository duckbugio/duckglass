import {type HTMLAttributes, useContext, useId, useRef, useState} from 'react';
import {MobileToolbarScopeContext} from '../layout/toolbarContext';
import {SettingsLayerContext} from '../layout/settingsLayerContext';
import {useOptionalLayoutMedia} from '../layout/layoutMediaContext';
import {useMediaQuery} from '../lib/useMediaQuery';
import {getCompactMediaQuery} from '../layout/breakpoints';
import {NativeGlassScrollContext} from '../native/NativeGlassScrollContent';

import {
    NativeSemanticSurfaceContext,
    createNativeSemanticSurface,
    useNativeSemanticSurface,
} from '../native/nativeSemanticSurface';
import './PageFrame.scss';

export type ToolbarProps = HTMLAttributes<HTMLDivElement> & {
    /** On an iPad in the shell, draw the strip as one wide native rail. */
    wideNativeRail?: boolean;
};

export const Toolbar = ({className, children, wideNativeRail = false, ...props}: ToolbarProps) => {
    const settingsLayer = useContext(SettingsLayerContext);
    const scrolling = useContext(NativeGlassScrollContext);
    const media = useOptionalLayoutMedia();
    const narrow = useMediaQuery(getCompactMediaQuery());
    const mobile = media?.isMobileLayout ?? narrow;
    const inlineRail = mobile || wideNativeRail;
    const id = useId();
    const anchor = useRef<HTMLDivElement>(null);
    const [surface] = useState(() => createNativeSemanticSurface('filterRail'));
    const active = useNativeSemanticSurface(
        anchor,
        surface,
        id,
        undefined,
        inlineRail && !settingsLayer && !scrolling,
    );
    return (
        <div
            ref={anchor}
            data-layout-debug-layer="toolbar"
            data-native-semantic-surface={inlineRail && !settingsLayer ? 'filterRail' : undefined}
            data-native-semantic-rail-active={active ? true : undefined}
            className={['dg-toolbar', 'dg-rail-layout__toolbar', className]
                .filter(Boolean)
                .join(' ')}
            {...props}
        >
            <MobileToolbarScopeContext.Provider value={!settingsLayer}>
                <NativeGlassScrollContext value={scrolling || (inlineRail && !settingsLayer)}>
                    <NativeSemanticSurfaceContext value={surface}>
                        {children}
                    </NativeSemanticSurfaceContext>
                </NativeGlassScrollContext>
            </MobileToolbarScopeContext.Provider>
        </div>
    );
};
