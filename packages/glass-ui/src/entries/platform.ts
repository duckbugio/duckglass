// @duckbugio/glass-ui/platform: device facts for the kit and the shell (apps never branch on them).
export type {DeviceMeta, Platform} from '../platform/index';
export {buildDeviceMeta, detectPlatform} from '../platform/index';
export {getTauriPlatformVersion, isIPad, isIPhone} from '../platform/platform';
export {isTauriShell} from '../platform/isTauriShell';
export {inheritTextSize, installDynamicType} from '../platform/dynamicType';
export {
    type SideBarEdge,
    followSheetSideBar,
    installSideBar,
    useSideBar,
} from '../platform/sideBar';
export {installMacTitlebarBehavior, syncMacWindowAppearance} from '../platform/macWindowAppearance';
export {installAppleNativeShellBehavior} from '../platform/appleNativeShell';
