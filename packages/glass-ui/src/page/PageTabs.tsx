import {type ReactNode, useId, useRef, useState} from 'react';
import {Tab, TabList} from '../core';
import {
    NativeSemanticSurfaceContext,
    createNativeSemanticSurface,
    useNativeSemanticItem,
    useNativeSemanticSurface,
} from '../native/nativeSemanticSurface';
import {useNavigation} from '../navigation/NavigationContext';
import './PageTabs.scss';

/** One view of a page: its name and the address that shows it (`/debts?tab=incoming`). */
export type PageTab = {id: string; title: string; href: string};

export type PageTabsProps = {
    /** The `id` of the view shown now. */
    value: string;
    items: readonly PageTab[];
    /** What the views are, for assistive technology ("Debts"). */
    'aria-label': string;
};

/**
 * The views of a page ("To me", "I owe"): the first child of `Toolbar`, declared once. The
 * toolbar places it: leading the toolbar on desktop and iPad, a row of its own above the filter
 * strip on a phone, the system's segmented control in a native shell. Each view is a link; a
 * choice replaces the history entry, so Back leaves the page rather than walking its views.
 *
 * Outside a `Toolbar` it draws nothing.
 */
export function PageTabs(_props: PageTabsProps): ReactNode {
    return null;
}

/**
 * One view: the strip's tab, and the native segment it registers. `TabList` hands it the tab's
 * state (`selected`, `tabIndex`, `onClick`), as to a `Tab`.
 */
function PageTabItem({
    tab,
    native,
    value,
    selected = false,
    tabIndex,
    onClick,
}: {
    tab: PageTab;
    native: boolean;
    value: string;
    selected?: boolean;
    tabIndex?: number;
    onClick?: () => void;
}) {
    const anchor = useRef<HTMLSpanElement>(null);
    const {active} = useNativeSemanticItem(
        anchor,
        {
            id: tab.id,
            items: [
                {
                    id: tab.id,
                    title: tab.title,
                    // Words alone: every view stays in sight.
                    symbol: '',
                    placement: 'leading',
                    selected,
                },
            ],
            onAction: () => onClick?.(),
        },
        native,
    );
    return (
        <span
            ref={anchor}
            className="dg-page-tabs__tab"
            data-native-glass-active={active || undefined}
            inert={active || undefined}
        >
            <Tab
                value={value}
                href={tab.href}
                selected={selected}
                tabIndex={tabIndex}
                onClick={onClick}
            >
                {tab.title}
            </Tab>
        </span>
    );
}

/** What `Toolbar` draws for its `PageTabs`: the strip, or its native segments. */
export function PageTabsView({
    value,
    items,
    'aria-label': label,
    layout,
    native,
}: PageTabsProps & {
    /** `row`: a phone's own row above the filter strip; `inline`: leading the toolbar. */
    layout: 'row' | 'inline';
    /** May the system draw the segments (a native shell, the toolbar not inside a scroll)? */
    native: boolean;
}) {
    const navigation = useNavigation();
    const anchor = useRef<HTMLDivElement>(null);
    const id = useId();
    const [surface] = useState(() => createNativeSemanticSurface('segmented'));
    const active = useNativeSemanticSurface(
        anchor,
        surface,
        `dg-page-tabs${id}`,
        undefined,
        native,
    );
    const choose = (next: string) => {
        const tab = items.find((item) => item.id === next);
        if (tab && tab.id !== value) navigation.navigate(tab.href, {replace: true});
    };
    return (
        <div
            ref={anchor}
            className="dg-page-tabs"
            data-layout={layout}
            data-native-semantic-surface={native ? 'segmented' : undefined}
            data-native-active={active ? true : undefined}
        >
            <NativeSemanticSurfaceContext value={native ? surface : null}>
                <TabList
                    className="dg-page-tabs__list"
                    value={value}
                    aria-label={label}
                    onUpdate={choose}
                >
                    {items.map((tab) => (
                        <PageTabItem key={tab.id} value={tab.id} tab={tab} native={native} />
                    ))}
                </TabList>
            </NativeSemanticSurfaceContext>
        </div>
    );
}
