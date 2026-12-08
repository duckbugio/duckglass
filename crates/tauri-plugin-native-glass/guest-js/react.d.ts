import type {RefObject} from 'react';
import type {MountOptions} from './index';
export function useNativeNavigation(
    anchor: RefObject<HTMLElement | null>,
    options: MountOptions,
    enabled?: boolean,
): boolean;
