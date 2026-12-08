import {type ComponentProps, useRef, useState} from 'react';
import {isTauriShell} from '../../platform/isTauriShell';
import {Tab, TabList} from '../../core';
import {
    NativeSemanticSurfaceContext,
    createNativeSemanticSurface,
    useNativeSemanticItem,
    useNativeSemanticSurface,
} from '../../native/nativeSemanticSurface';

import './SheetSection.scss';

function SheetTab(tab: ComponentProps<typeof Tab>) {
    const anchor = useRef<HTMLSpanElement>(null);
    const {active} = useNativeSemanticItem(
        anchor,
        {
            id: tab.value,
            items: [
                {
                    id: tab.value,
                    title: String(tab.children),
                    // Words alone, so that every section is in view.
                    symbol: '',
                    placement: 'leading',
                    selected: tab.selected,
                },
            ],
            onAction: () => tab.onClick?.(),
        },
        true,
    );
    return (
        <span
            ref={anchor}
            className="dg-sheet-tabs__tab"
            data-native-glass-active={active || undefined}
            inert={active || undefined}
        >
            <Tab {...tab} />
        </span>
    );
}

/** The sections of a sheet: the system's own segments in a native shell, pills elsewhere. */
export function SheetTabs<T extends string>({
    surfaceId,
    value,
    tabs,
    onChange,
}: {
    surfaceId: string;
    value: T;
    tabs: readonly {value: T; label: string}[];
    onChange: (value: T) => void;
}) {
    const anchor = useRef<HTMLDivElement>(null);
    const native = isTauriShell();
    const [surface] = useState(() => createNativeSemanticSurface('segmented'));
    const active = useNativeSemanticSurface(anchor, surface, surfaceId, undefined, native);
    return (
        <div
            ref={anchor}
            className="dg-sheet-tabs"
            data-native-semantic-surface={native ? 'segmented' : undefined}
            data-native-active={active ? true : undefined}
        >
            <NativeSemanticSurfaceContext value={native ? surface : null}>
                <TabList
                    className="dg-sheet-tabs__list"
                    size="m"
                    value={value}
                    onUpdate={(next) => onChange(next as T)}
                >
                    {tabs.map((tab) => (
                        <SheetTab key={tab.value} value={tab.value}>
                            {tab.label}
                        </SheetTab>
                    ))}
                </TabList>
            </NativeSemanticSurfaceContext>
        </div>
    );
}
