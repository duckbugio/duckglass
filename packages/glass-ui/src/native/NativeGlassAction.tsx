import {type ReactNode, useId, useMemo, useRef} from 'react';
import type {NavigationAction} from '@duckbugio/glass-native';
import {useNativeGlassSurface} from './useNativeGlassSurface';
import './NativeGlassNavigation.scss';

type Props = {
    label: string;
    symbol: string;
    disabled?: boolean;
    selected?: boolean;
    enabled?: boolean;
    onActivate: (action: NavigationAction) => void;
    children: ReactNode;
};

/** Adds the system glass presentation to an existing canonical action and its callback. */
export const NativeGlassAction = ({
    label,
    symbol,
    disabled,
    selected,
    enabled = true,
    onActivate,
    children,
}: Props) => {
    const id = useId();
    const anchor = useRef<HTMLSpanElement>(null);
    const options = useMemo(
        () => ({
            id,
            presentation: 'buttons' as const,
            compact: true,
            items: [{id: 'action', title: label, symbol, disabled, selected}],
            onAction: onActivate,
        }),
        [id, label, symbol, disabled, selected, onActivate],
    );
    const active = useNativeGlassSurface(anchor, options, enabled);
    return (
        <span
            ref={anchor}
            className="dg-native-glass-action"
            data-native-glass-active={active ? true : undefined}
            inert={active ? true : undefined}
        >
            {children}
        </span>
    );
};
