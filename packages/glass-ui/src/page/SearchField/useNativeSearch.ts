import {useNativeGlassId} from '../../native/useNativeGlassId';
import {type RefObject, useCallback, useMemo, useRef, useState} from 'react';
import {focusNavigationItem} from '@duckbugio/glass-native';
import {useNativeControlPresentation} from '../../native/nativeSemanticSurface';
import {useFindShortcut} from './useFindShortcut';
import {dismissNativeOutsideOverlays} from '../../core/useOverlayLayer';
import {createNativeSearchRevision} from './nativeSearchRevision';
import {t} from '../../intl';

const searchItems = (label: string, value: string, revision: number, disabled?: boolean) => [
    {
        id: 'search',
        title: label,
        symbol: '',
        disabled,
        search: {value, placeholder: label, cancelLabel: t('common.cancel'), revision},
    },
];

export function useNativeSearch({
    inputRef,
    id: suppliedId,
    value,
    disabled,
    label,
    findShortcut,
    onValueChange,
    onClear,
    enabled = true,
    interactive = true,
}: {
    inputRef: RefObject<HTMLInputElement | null>;
    id?: string;
    value: string;
    disabled?: boolean;
    label: string;
    findShortcut: boolean;
    onValueChange: (value: string) => void;
    onClear?: () => void;
    enabled?: boolean;
    interactive?: boolean;
}) {
    const id = useNativeGlassId();
    const focusTarget = useRef({surfaceId: id, itemId: 'search'});
    const [expanded, setExpanded] = useState(false);
    const [revisions] = useState(() => createNativeSearchRevision(value));
    const activeRef = useRef(false);
    const requestFocus = useCallback(() => {
        setExpanded(true);
        if (activeRef.current) {
            focusNavigationItem(focusTarget.current.surfaceId, focusTarget.current.itemId).catch(
                () => inputRef.current?.focus(),
            );
        } else {
            inputRef.current?.focus();
            inputRef.current?.select();
        }
    }, [inputRef]);
    const shortcutRef = useFindShortcut(findShortcut, requestFocus);
    const configuration = useMemo(
        () => ({
            id,
            presentation: 'search' as const,
            interactive,
            items: searchItems(label, value, revisions.resolve(value), disabled),
            onAction: requestFocus,
            onSearchChange: (event: {value: string; revision: number}) => {
                if (!revisions.record(event)) return;
                if (!event.value && value && onClear) onClear();
                else onValueChange(event.value);
            },
            onSearchFocusChange: (event: {focused: boolean}) => {
                if (event.focused) dismissNativeOutsideOverlays(shortcutRef.current);
                setExpanded(event.focused);
            },
        }),
        [
            id,
            label,
            disabled,
            interactive,
            value,
            requestFocus,
            onValueChange,
            onClear,
            shortcutRef,
            revisions,
        ],
    );
    const {active, surfaceId, itemId, native} = useNativeControlPresentation(
        shortcutRef,
        configuration,
        enabled,
    );
    focusTarget.current = {surfaceId, itemId};
    activeRef.current = active;
    return {shortcutRef, native, expanded, setExpanded, inputId: suppliedId ?? id};
}
