import {useMediaQuery} from '../lib/useMediaQuery';
import {isIPad, isIPhone} from '../platform/platform';
import {getCompactMediaQuery} from './breakpoints';

/** An iPad, or a foldable iPhone while its large screen is open. */
export function useTabletLayout(): boolean {
    const narrow = useMediaQuery(getCompactMediaQuery());
    return isIPad() || (isIPhone() && !narrow);
}
