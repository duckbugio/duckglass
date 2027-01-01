import {icons} from '@duckbugio/glass-icons';
import {
    Button,
    ConfirmDeleteModal,
    ConfirmDialog,
    Dialog,
    DialogPrompt,
    Drawer,
    DropdownMenu,
    Flex,
    Menu,
    type MenuItem,
    Popup,
    RowActionsMenu,
    SheetData,
    SheetFact,
    SheetFooter,
    SheetSection,
    SheetTabs,
    Text,
    TextInput,
    useToaster,
} from '@duckbugio/glass-ui';
import {MediaViewer, type MediaViewerItem} from '@duckbugio/glass-ui/media';
import {DetailSheet, ScrollArea} from '@duckbugio/glass-ui/page';
import {useRef, useState} from 'react';

import {Demo, Section} from '../Section';

const swatch = (fill: string, label: string) =>
    `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="${fill}"/><text x="600" y="420" font-size="96" text-anchor="middle" fill="white" font-family="system-ui">${label}</text></svg>`,
    )}`;

const MEDIA: MediaViewerItem[] = [
    {key: 'one', name: 'first.svg', kind: 'image', src: swatch('#2f6fed', 'One')},
    {key: 'two', name: 'second.svg', kind: 'image', src: swatch('#7a4ff0', 'Two')},
    {key: 'three', name: 'notes.pdf', kind: 'file'},
];

const MENU_ITEMS: MenuItem[] = [
    {id: 'edit', text: 'Edit', icon: icons.pencil, action: () => undefined},
    {id: 'share', text: 'Share', icon: icons.share, action: () => undefined},
    {type: 'separator'},
    {id: 'delete', text: 'Delete', icon: icons.trash2, theme: 'danger', action: () => undefined},
];

function Dialogs() {
    const [dialog, setDialog] = useState(false);
    const [form, setForm] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const [remove, setRemove] = useState(false);
    return (
        <>
            <Demo name="Dialog, Dialog.Form">
                <Button tone="secondary" onClick={() => setDialog(true)}>
                    Open dialog
                </Button>
                <Button tone="secondary" onClick={() => setForm(true)}>
                    Open form
                </Button>
                <Dialog open={dialog} onClose={() => setDialog(false)} title="A dialog">
                    <Dialog.Header caption="A dialog" subtitle="With a subtitle" />
                    <Dialog.Body>
                        <Text>Dialog body text.</Text>
                    </Dialog.Body>
                    <Dialog.Footer
                        textButtonApply="Done"
                        textButtonCancel="Cancel"
                        onClickButtonApply={() => setDialog(false)}
                        onClickButtonCancel={() => setDialog(false)}
                    />
                </Dialog>
                <Dialog.Form title="New item" open={form} onOpenChange={setForm}>
                    <Dialog.Body>
                        <TextInput label="Name" placeholder="Item name" />
                    </Dialog.Body>
                    <Dialog.Footer
                        textButtonApply="Create"
                        textButtonCancel="Cancel"
                        onClickButtonApply={() => setForm(false)}
                        onClickButtonCancel={() => setForm(false)}
                    />
                </Dialog.Form>
            </Demo>
            <Demo name="ConfirmDialog, ConfirmDeleteModal">
                <Button tone="secondary" onClick={() => setConfirm(true)}>
                    Confirm
                </Button>
                <Button tone="danger" onClick={() => setRemove(true)}>
                    Delete
                </Button>
                <ConfirmDialog
                    open={confirm}
                    title="Archive the item?"
                    message="It can be restored later."
                    confirmLabel="Archive"
                    cancelLabel="Cancel"
                    onConfirm={() => setConfirm(false)}
                    onOpenChange={setConfirm}
                />
                <ConfirmDeleteModal
                    open={remove}
                    title="Delete the item?"
                    message="This cannot be undone."
                    confirmText="Delete"
                    cancelText="Cancel"
                    onConfirm={async () => setRemove(false)}
                    onOpenChange={setRemove}
                />
            </Demo>
            <Demo name="DialogPrompt">
                <DialogPrompt
                    text="What should this project be called?"
                    description="You can rename it later."
                />
            </Demo>
        </>
    );
}

function Sheets() {
    const [drawer, setDrawer] = useState(false);
    const [panel, setPanel] = useState(false);
    const [sheet, setSheet] = useState(false);
    const [tab, setTab] = useState<'details' | 'history'>('details');
    return (
        <>
            <Demo name="Drawer">
                <Button tone="secondary" onClick={() => setDrawer(true)}>
                    Open drawer
                </Button>
                <Drawer open={drawer} onOpenChange={setDrawer} title="Drawer" subtitle="Side panel">
                    <div style={{padding: 16}}>
                        <Text>Drawer content.</Text>
                    </div>
                </Drawer>
                <Button tone="secondary" onClick={() => setPanel(true)}>
                    Open side panel
                </Button>
                <Drawer
                    open={panel}
                    onOpenChange={setPanel}
                    title="Panel"
                    variant="panel"
                    size={480}
                >
                    <div style={{padding: 16}}>
                        <Text>An entity beside its list.</Text>
                    </div>
                </Drawer>
            </Demo>
            <Demo name="DetailSheet, SheetSection, SheetFact, SheetData, SheetTabs, SheetFooter">
                <Button tone="secondary" onClick={() => setSheet(true)}>
                    Open detail sheet
                </Button>
                <DetailSheet
                    open={sheet}
                    onClose={() => setSheet(false)}
                    title="Item details"
                    subtitle="Updated today"
                >
                    {/* A sheet's content scrolls in a ScrollArea, which carries the side inset. */}
                    <ScrollArea>
                        <SheetTabs
                            surfaceId="gallery-sheet"
                            value={tab}
                            tabs={[
                                {value: 'details', label: 'Details'},
                                {value: 'history', label: 'History'},
                            ]}
                            onChange={setTab}
                        />
                        <SheetSection title="Facts">
                            <SheetFact label="Owner">Ada Lovelace</SheetFact>
                            <SheetFact label="Status">Open</SheetFact>
                            <SheetFact label="Created" stacked>
                                8 December 2026
                            </SheetFact>
                        </SheetSection>
                        <SheetData
                            title="Payload"
                            value={{id: 42, tags: ['a', 'b'], nested: {ok: true}}}
                        />
                    </ScrollArea>
                    <SheetFooter>
                        <Button tone="primary" onClick={() => setSheet(false)}>
                            Done
                        </Button>
                    </SheetFooter>
                </DetailSheet>
            </Demo>
        </>
    );
}

function Menus() {
    const anchor = useRef<HTMLButtonElement>(null);
    const [popup, setPopup] = useState(false);
    const toaster = useToaster();
    return (
        <>
            <Demo name="Menu">
                <Menu>
                    <Menu.Group label="Actions">
                        <Menu.Item>Rename</Menu.Item>
                        <Menu.Item>Duplicate</Menu.Item>
                    </Menu.Group>
                    <Menu.Item theme="danger">Delete</Menu.Item>
                </Menu>
            </Demo>
            <Demo name="DropdownMenu, RowActionsMenu">
                <DropdownMenu
                    items={MENU_ITEMS}
                    switcher={<Button tone="secondary">Open menu</Button>}
                />
                <RowActionsMenu items={MENU_ITEMS} label="Row actions" />
            </Demo>
            <Demo name="Popup">
                <Button ref={anchor} tone="secondary" onClick={() => setPopup((open) => !open)}>
                    Toggle popup
                </Button>
                <Popup
                    open={popup}
                    anchorRef={anchor}
                    onOpenChange={setPopup}
                    placement="bottom-start"
                >
                    <div style={{padding: 12}}>
                        <Text>Popup content</Text>
                    </div>
                </Popup>
            </Demo>
            <Demo name="Toaster">
                <Flex gap={8} wrap>
                    <Button
                        tone="secondary"
                        onClick={() =>
                            toaster.add({
                                name: `saved-${Date.now()}`,
                                title: 'Saved',
                                theme: 'success',
                                autoHiding: 4000,
                            })
                        }
                    >
                        Success toast
                    </Button>
                    <Button
                        tone="secondary"
                        onClick={() =>
                            toaster.add({
                                name: `failed-${Date.now()}`,
                                title: 'Could not save',
                                content: 'Check the connection and try again.',
                                theme: 'danger',
                                autoHiding: 4000,
                            })
                        }
                    >
                        Error toast
                    </Button>
                </Flex>
            </Demo>
        </>
    );
}

function Media() {
    const [index, setIndex] = useState<number | null>(null);
    return (
        <Demo name="MediaViewer">
            {MEDIA.filter((item) => item.src).map((item, position) => (
                <button
                    key={item.key}
                    type="button"
                    className="gallery-thumb"
                    onClick={() => setIndex(position)}
                    aria-label={`Open ${item.name}`}
                >
                    <img src={item.src} alt="" width={96} height={64} />
                </button>
            ))}
            {index === null ? null : (
                <MediaViewer
                    items={MEDIA}
                    index={index}
                    onIndexChange={setIndex}
                    onClose={() => setIndex(null)}
                />
            )}
        </Demo>
    );
}

export function Overlays() {
    return (
        <Section id="overlays" title="Overlays, sheets and menus">
            <Dialogs />
            <Sheets />
            <Menus />
            <Media />
        </Section>
    );
}
