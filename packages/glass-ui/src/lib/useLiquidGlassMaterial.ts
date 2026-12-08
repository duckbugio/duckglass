import {useLiquidGlass} from '../appearance/index';
import {useNativeGlassSupport} from './useNativeGlassSupport';

export function useLiquidGlassMaterial(active = true) {
    const enabled = useLiquidGlass();
    const supported = useNativeGlassSupport(active && enabled);
    return supported && enabled;
}
