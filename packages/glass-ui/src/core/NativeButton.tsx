import {type ReactNode, type Ref, useImperativeHandle, useRef} from 'react';
import {useNativeGlassControl} from '../native/useNativeGlassControl';

type NativeAttributes = ReturnType<typeof useNativeGlassControl>;

/** Keep the canonical DOM action as the event target and geometry owner. */
export function NativeButton({
    forwardedRef,
    symbol,
    label,
    disabled,
    prominent,
    iconOnly,
    loading,
    children,
}: {
    forwardedRef: Ref<HTMLElement>;
    symbol: string;
    label: string;
    disabled: boolean;
    prominent: boolean;
    iconOnly: boolean;
    loading: boolean;
    children: (ref: Ref<HTMLElement>, native: NativeAttributes) => ReactNode;
}) {
    const anchor = useRef<HTMLElement>(null);
    const native = useNativeGlassControl(anchor, {
        label,
        symbol,
        disabled: disabled || loading,
        enabled: !loading,
        prominent,
        compact: iconOnly,
        onActivate: () => anchor.current?.click(),
    });
    useImperativeHandle<HTMLElement | null, HTMLElement | null>(
        forwardedRef,
        () => anchor.current,
        [],
    );
    return children(anchor, native);
}
