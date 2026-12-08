import {useContext, useId} from 'react';
import {NativeGlassHeaderSlotContext, NativeGlassScopeContext} from './NativeGlassScrollContent';

/** Header actions replace their model in a persistent native slot across route portals. */
export function useNativeGlassId() {
    const local = useId();
    const slot = useContext(NativeGlassHeaderSlotContext);
    const scope = useContext(NativeGlassScopeContext);
    return slot ? `${scope}dg-header-${slot}` : local;
}
