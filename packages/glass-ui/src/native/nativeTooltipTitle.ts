import {detectPlatform} from '../platform/platform';
import {getShortcutLabel} from '../components/ShortcutHint';

/** WebKit's standard macOS tooltip stays above native sibling controls. */
export function nativeTooltipTitle(
    label: string,
    keys?: readonly ('mod' | 'alt' | 'shift' | 'B')[],
) {
    if (detectPlatform() !== 'macos') return undefined;
    return keys ? `${label} (${getShortcutLabel(keys)})` : label;
}
