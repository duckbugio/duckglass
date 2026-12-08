import {useCallback, useContext, useLayoutEffect, useRef, useState} from 'react';
import {useLiquidGlass} from '../appearance';
import {isTauriShell} from '../platform/isTauriShell';
import {useNativeGlassSupport} from '../lib/useNativeGlassSupport';
import {type NativePicker, changeNativePickerQuery, readNativePicker} from './nativePickerModel';
import {NativeGlassScrollContext} from './NativeGlassScrollContent';
import {t} from '../intl';
import {readNativePickerArtwork} from './nativePickerArtwork';

/** Interface strings and the presentation rule the native picker cannot read from the DOM. */
const localizePicker = (picker: NativePicker): NativePicker => ({
    ...picker,
    emptyText: picker.emptyText ?? t('filters.noOptions'),
    searchPlaceholder: t('observability.filters.search'),
});

export function useNativePickerSource(
    title: string,
    multiple: boolean,
    onOpen?: () => void,
    allowNative = true,
) {
    const liquidGlass = useLiquidGlass();
    const scrollingContent = useContext(NativeGlassScrollContext);
    const eligible = allowNative && liquidGlass && !scrollingContent && isTauriShell();
    const supported = useNativeGlassSupport(eligible);
    const enabled = supported && eligible;
    const sourceRef = useRef<HTMLDivElement>(null);
    const [root, setRoot] = useState<HTMLDivElement | null>(null);
    const bindSource = useCallback((node: HTMLDivElement | null) => {
        sourceRef.current = node;
        setRoot(node);
    }, []);
    const identities = useRef(new WeakMap<HTMLElement, string>());
    const actions = useRef(new Map<string, HTMLElement>());
    const latestOpen = useRef(onOpen);
    latestOpen.current = onOpen;
    const [picker, setPicker] = useState<NativePicker>();
    useLayoutEffect(() => {
        if (!root || !enabled) return undefined;
        let disposed = false;
        const read = () => {
            if (disposed) return;
            const next = readNativePicker(
                root,
                title,
                multiple,
                identities.current,
                actions.current,
                (label) => readNativePickerArtwork(label, read),
            );
            const localized = localizePicker(next);
            setPicker((current) =>
                JSON.stringify(current) === JSON.stringify(localized) ? current : localized,
            );
        };
        const open = () => latestOpen.current?.();
        const observer = new MutationObserver(read);
        observer.observe(root, {
            subtree: true,
            childList: true,
            characterData: true,
            attributes: true,
        });
        observer.observe(document.body, {attributes: true, attributeFilter: ['class']});
        observer.observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
        root.addEventListener('native-picker-open', open);
        read();
        return () => {
            observer.disconnect();
            disposed = true;
            root.removeEventListener('native-picker-open', open);
        };
    }, [enabled, title, multiple, root]);
    return {
        eligible,
        enabled,
        sourceRef,
        bindSource,
        picker: enabled ? picker : undefined,
        onPickerChange: ({optionId}: {optionId: string}) => actions.current.get(optionId)?.click(),
        onPickerQuery: ({query}: {query: string}) =>
            changeNativePickerQuery(sourceRef.current, query),
        onPickerOpenChange: ({open}: {open: boolean}) => {
            if (!open) return;
            latestOpen.current?.();
            for (const section of sourceRef.current?.querySelectorAll(
                '[data-native-picker-section]',
            ) ?? [])
                section.dispatchEvent(new Event('native-picker-open'));
        },
    };
}
