import type {ReactNode} from 'react';
import type {useNativePickerSource} from './useNativePickerSource';

/** The native view renders these choices; this source retains the canonical React callbacks. */
export const NativePickerSource = ({
    source,
    label,
    children,
}: {
    source: ReturnType<typeof useNativePickerSource>;
    label?: string;
    children: ReactNode;
}) =>
    source.enabled ? (
        <div ref={source.bindSource} hidden data-native-picker-section={label}>
            {children}
        </div>
    ) : null;
