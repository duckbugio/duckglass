import {AppIcon, Button, Flex, Text, useMediaQuery} from '@duckbugio/glass-ui';
import {
    ActionsMenu,
    BackLink,
    CreateButton,
    HeaderActionGroup,
    HelpButton,
    Page,
    PageContent,
    PageTabs,
    RAIL_WIDTH_DEFAULT,
    RailLayout,
    ResizeHandle,
    ScrollArea,
    SearchField,
    SearchFieldSkeleton,
    SettingsButton,
    SideIsland,
    SideIslandHeader,
    SideIslandSkeleton,
    SplitPane,
    Toolbar,
} from '@duckbugio/glass-ui/page';
import {useState} from 'react';

import {SettingsIcon} from '../icons';
import {Demo, Section} from '../Section';

const ACTIONS = [
    {id: 'export', text: 'Export', action: () => undefined},
    {id: 'archive', text: 'Archive', action: () => undefined},
];

const ITEMS = Array.from({length: 18}, (_, index) => `Item ${index + 1}`);

const VIEWS = [
    {id: 'open', title: 'Open', href: '#page-open'},
    {id: 'closed', title: 'Closed', href: '#page-closed'},
];

function PageToolbar() {
    const [query, setQuery] = useState('');
    return (
        <Toolbar>
            <PageTabs value="open" items={VIEWS} aria-label="Views" />
            <SearchField
                value={query}
                onValueChange={setQuery}
                placeholder="Search"
                onClear={() => setQuery('')}
            />
            <HeaderActionGroup>
                <HelpButton title="About this page" summary="A short explanation.">
                    <Text>Help content written by the app.</Text>
                </HelpButton>
                <ActionsMenu label="More actions" items={ACTIONS} />
                <SettingsButton label="Settings" icon={SettingsIcon} href="#page" />
            </HeaderActionGroup>
            <CreateButton label="Create" />
        </Toolbar>
    );
}

function PageDemo() {
    return (
        <Demo
            name="Page, Toolbar, PageTabs, SearchField, HeaderActionGroup, HelpButton, ActionsMenu, SettingsButton, CreateButton, ScrollArea, PageContent"
            wide
        >
            <div className="gallery-frame gallery-fill">
                <Page>
                    <PageToolbar />
                    <ScrollArea>
                        <PageContent>
                            {ITEMS.map((item) => (
                                <Text as="p" key={item}>
                                    {item}
                                </Text>
                            ))}
                        </PageContent>
                    </ScrollArea>
                </Page>
            </div>
        </Demo>
    );
}

function RailDemo() {
    const mobile = useMediaQuery('(max-width: 768px)');
    const [open, setOpen] = useState(true);
    const [width, setWidth] = useState(RAIL_WIDTH_DEFAULT);
    const [resizing, setResizing] = useState(false);
    return (
        <Demo name="RailLayout, SideIsland, SideIslandHeader" wide>
            <div className="gallery-frame gallery-fill">
                <RailLayout
                    islandId="gallery-rail"
                    side="right"
                    open={open}
                    isMobile={mobile}
                    isCompactTablet={false}
                    width={width}
                    label="Show overview"
                    toggleIcon={() => <AppIcon name="sidebar" />}
                    onToggle={() => setOpen((value) => !value)}
                    onWidthChange={setWidth}
                    onResizingChange={setResizing}
                    resizing={resizing}
                    shortcutKeys={['mod', 'B']}
                    island={
                        <SideIsland>
                            <SideIslandHeader
                                title="Overview"
                                actions={
                                    <Button tone="ghost" icon="plus" iconOnly aria-label="Add" />
                                }
                            />
                            <Text color="secondary">Rail content</Text>
                        </SideIsland>
                    }
                >
                    <ScrollArea>
                        <PageContent>
                            <Text>The workspace beside the rail.</Text>
                        </PageContent>
                    </ScrollArea>
                </RailLayout>
            </div>
        </Demo>
    );
}

function PartsDemo() {
    const [value, setValue] = useState(240);
    return (
        <>
            <Demo name="BackLink">
                <BackLink to="#page" label="All items" />
            </Demo>
            <Demo name="SearchFieldSkeleton, SideIslandSkeleton">
                <Flex direction="column" gap={8} className="gallery-fill">
                    <SearchFieldSkeleton />
                    <SideIslandSkeleton rowCount={3} />
                </Flex>
            </Demo>
            <Demo name="SplitPane, ResizeHandle" wide>
                <div className="gallery-frame gallery-fill" style={{height: 180}}>
                    <SplitPane style={{display: 'flex', height: '100%'}}>
                        <div style={{width: value, padding: 12}}>
                            <Text>{value}px</Text>
                        </div>
                        <ResizeHandle
                            value={value}
                            minValue={160}
                            maxValue={420}
                            growDirection="right"
                            ariaLabel="Resize the left pane"
                            onValueChange={setValue}
                            onResizingChange={() => undefined}
                            resetValue={240}
                        />
                        <div style={{flex: 1, padding: 12}}>
                            <Text color="secondary">Right pane</Text>
                        </div>
                    </SplitPane>
                </div>
            </Demo>
        </>
    );
}

export function PageFrame() {
    return (
        <Section id="page" title="Page frame">
            <PageDemo />
            <RailDemo />
            <PartsDemo />
        </Section>
    );
}
