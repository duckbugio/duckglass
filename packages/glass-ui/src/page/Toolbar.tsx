import {
    Children,
    type HTMLAttributes,
    type ReactElement,
    type ReactNode,
    type RefObject,
    isValidElement,
    useContext,
    useId,
    useRef,
    useState,
} from 'react';
import {MobileToolbarScopeContext} from '../layout/toolbarContext';
import {SettingsLayerContext} from '../layout/settingsLayerContext';
import {PageLeadContext} from '../layout/pageLeadContext';
import {SheetTitleContext} from '../layout/sheetTitleContext';
import {useOptionalLayoutMedia} from '../layout/layoutMediaContext';
import {useMediaQuery} from '../lib/useMediaQuery';
import {getCompactMediaQuery} from '../layout/breakpoints';
import {NativeGlassScrollContext} from '../native/NativeGlassScrollContent';

import {
    NativeSemanticSurfaceContext,
    createNativeSemanticSurface,
    useNativeSemanticSurface,
} from '../native/nativeSemanticSurface';
import {PageTabs, type PageTabsProps, PageTabsView} from './PageTabs';
import {ToolbarLead} from './PageHeader/ToolbarLead';
import './PageFrame.scss';

export type ToolbarProps = HTMLAttributes<HTMLDivElement> & {
    /** On an iPad in the shell, draw the strip as one wide native rail. */
    wideNativeRail?: boolean;
};

/** The toolbar's `PageTabs`, taken out of the rail; the rest stays in order. */
function splitTabs(children: ReactNode) {
    let tabs: ReactElement<PageTabsProps> | undefined;
    const rest: ReactNode[] = [];
    Children.forEach(children, (child) => {
        if (!tabs && isValidElement<PageTabsProps>(child) && child.type === PageTabs) tabs = child;
        else rest.push(child);
    });
    return {tabs: tabs?.props, rest: tabs ? rest : children};
}

type RailProps = HTMLAttributes<HTMLDivElement> & {
    anchor: RefObject<HTMLDivElement | null>;
    surface: ReturnType<typeof createNativeSemanticSurface>;
    inlineRail: boolean;
    settingsLayer: boolean;
    scrolling: boolean;
    active: boolean;
    /** The rail stands under a row of page views: the stack around both is the positioned toolbar. */
    stacked: boolean;
};

/** The strip of filters and actions: the native filter rail's anchor on a phone and an iPad. */
function ToolbarRail({
    anchor,
    surface,
    inlineRail,
    settingsLayer,
    scrolling,
    active,
    stacked,
    className,
    children,
    ...props
}: RailProps) {
    const native = inlineRail && !settingsLayer;
    return (
        <div
            ref={anchor}
            data-layout-debug-layer={stacked ? undefined : 'toolbar'}
            data-native-semantic-surface={native ? 'filterRail' : undefined}
            data-native-semantic-rail-active={active ? true : undefined}
            className={['dg-toolbar', stacked ? undefined : 'dg-rail-layout__toolbar', className]
                .filter(Boolean)
                .join(' ')}
            {...props}
        >
            <MobileToolbarScopeContext.Provider value={!settingsLayer}>
                <NativeGlassScrollContext value={scrolling || native}>
                    <NativeSemanticSurfaceContext value={surface}>
                        {children}
                    </NativeSemanticSurfaceContext>
                </NativeGlassScrollContext>
            </MobileToolbarScopeContext.Provider>
        </div>
    );
}

/**
 * The page's toolbar: `PageTabs` first when the page has views, then `Filters`, `SearchField`,
 * `ActionsMenu`, `SettingsButton`, `HelpButton`, `CreateButton`. The shell places each per
 * device; the views never share the filter strip (on a phone they are a row above it). On a
 * desktop screen below its section's root the row starts with Back and the screen's title.
 */
export const Toolbar = ({className, children, wideNativeRail = false, ...props}: ToolbarProps) => {
    const settingsLayer = Boolean(useContext(SettingsLayerContext));
    const scrolling = useContext(NativeGlassScrollContext);
    const media = useOptionalLayoutMedia();
    const narrow = useMediaQuery(getCompactMediaQuery());
    const mobile = media?.isMobileLayout ?? narrow;
    const inlineRail = mobile || wideNativeRail;
    const id = useId();
    const anchor = useRef<HTMLDivElement>(null);
    const [surface] = useState(() => createNativeSemanticSurface('filterRail'));
    const native = inlineRail && !settingsLayer && !scrolling;
    const active = useNativeSemanticSurface(anchor, surface, id, undefined, native);
    const pageLead = useContext(PageLeadContext);
    const inSheet = useContext(SheetTitleContext) !== null;
    // A phone and an iPad's native rail show Back in their own bars; a layer or a sheet has its own.
    const lead = pageLead && !inlineRail && !settingsLayer && !inSheet ? pageLead : null;
    const led = (content: ReactNode) =>
        lead ? <ToolbarLead lead={lead}>{content}</ToolbarLead> : content;
    const {tabs, rest} = splitTabs(children);
    const rail = {anchor, surface, inlineRail, settingsLayer, scrolling, active, className};
    if (!tabs)
        return (
            <ToolbarRail {...rail} {...props} stacked={false}>
                {led(rest)}
            </ToolbarRail>
        );
    const layout = mobile ? 'row' : 'inline';
    return (
        <div
            data-layout-debug-layer="toolbar"
            className="dg-toolbar-stack dg-rail-layout__toolbar"
            data-tabs-layout={layout}
            {...props}
        >
            {led(
                <>
                    <PageTabsView {...tabs} layout={layout} native={native} />
                    <ToolbarRail {...rail} stacked>
                        {rest}
                    </ToolbarRail>
                </>,
            )}
        </div>
    );
};
