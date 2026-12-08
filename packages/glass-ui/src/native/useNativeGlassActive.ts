import {isTauriShell} from '../platform/isTauriShell';
import {useLiquidGlass} from '../appearance/index';

/** Native glass controls can be presented over the webview in this session. */
export const useNativeGlassActive = () => {
    const liquidGlass = useLiquidGlass();
    return liquidGlass && isTauriShell();
};
