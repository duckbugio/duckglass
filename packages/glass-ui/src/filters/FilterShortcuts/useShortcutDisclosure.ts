import {type RefObject, useId, useState} from 'react';
import {useHoverDisclosure} from '../../lib/useHoverDisclosure';
import {useFilterSheet} from '../FilterSheet';

/** Opens under the pointer like every other filter of the bar. */
export function useShortcutDisclosure(
    open: boolean,
    anchor: RefObject<HTMLButtonElement | null>,
    change: (open: boolean) => void,
) {
    const boundaryId = useId();
    const sheet = useFilterSheet();
    const disclosure = useHoverDisclosure(open, change, {
        focusBoundaryId: boundaryId,
        nativeAnchorRef: anchor,
        hover: !sheet,
    });
    const [returned, setReturned] = useState(false);
    if (returned && !open) setReturned(false);
    return {
        ...disclosure,
        boundaryId,
        sheet,
        setReturned,
        // Focus left on the trigger would hold a menu opened by the pointer.
        withFocus: disclosure.focusOnOpen || returned,
    };
}
