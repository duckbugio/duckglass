import {
    Avatar,
    CardDeleteMenu,
    CardTable,
    Flex,
    InfiniteListFooter,
    ItemCardTwoRows,
    ItemCardTwoRowsSkeleton,
    Label,
    type MenuItem,
    MetaInline,
    MetaRow,
    MetaValue,
    PullToRefresh,
    RecordItem,
    RecordList,
    RecordListSkeleton,
    RecordTableSkeleton,
    RowActionsMenu,
    SideMenuButton,
    StatusCards,
    SummaryCard,
    Table,
    type TableColumnConfig,
    TableSelection,
    Text,
} from '@duckbugio/glass-ui';
import {useState} from 'react';

import {ActivityIcon, BoxIcon, FlagIcon, PersonIcon} from '../icons';
import {Demo, Section} from '../Section';

type Row = {id: string; name: string; owner: string; status: string; updated: string};

const ROWS: Row[] = [
    {id: '1', name: 'Checkout flow', owner: 'Ada Lovelace', status: 'Open', updated: 'Today'},
    {
        id: '2',
        name: 'Search ranking',
        owner: 'Grace Hopper',
        status: 'In review',
        updated: 'Yesterday',
    },
    {id: '3', name: 'Billing export', owner: 'Alan Turing', status: 'Done', updated: '2 Dec'},
    {id: '4', name: 'Push settings', owner: 'Barbara Liskov', status: 'Open', updated: '28 Nov'},
];

const COLUMNS: TableColumnConfig<Row>[] = [
    {id: 'name', name: 'Name', template: (row) => <Text>{row.name}</Text>},
    {
        id: 'owner',
        name: 'Owner',
        template: (row) => (
            <Flex gap={6} alignItems="center">
                <Avatar name={row.owner} size={20} />
                <Text>{row.owner}</Text>
            </Flex>
        ),
    },
    {
        id: 'status',
        name: 'Status',
        template: (row) => (
            <Label theme={row.status === 'Done' ? 'success' : 'info'}>{row.status}</Label>
        ),
    },
    {
        id: 'updated',
        name: 'Updated',
        align: 'end',
        template: (row) => <Text color="secondary">{row.updated}</Text>,
    },
];

const ROW_MENU: MenuItem[] = [
    {id: 'open', text: 'Open', action: () => undefined},
    {id: 'delete', text: 'Delete', theme: 'danger', action: () => undefined},
];

const pause = () => new Promise((resolve) => setTimeout(resolve, 800));

function Tables() {
    const [selected, setSelected] = useState<string[]>(['2']);
    return (
        <>
            <Demo name="Table" wide>
                <div className="gallery-fill">
                    <Table data={ROWS} columns={COLUMNS} />
                </div>
            </Demo>
            <Demo name="TableSelection (records)" wide>
                <div className="gallery-fill">
                    <TableSelection
                        variant="records"
                        data={ROWS}
                        columns={COLUMNS}
                        emptyMessage="Nothing here"
                        selectedIds={selected}
                        onSelectionChange={setSelected}
                        getRowDescriptor={(row) => ({id: row.id})}
                    />
                </div>
            </Demo>
            <Demo name="CardTable">
                <div className="gallery-fill">
                    <CardTable
                        data={ROWS.slice(0, 2)}
                        columns={COLUMNS}
                        emptyMessage="Nothing here"
                        compact
                    />
                </div>
            </Demo>
            <Demo name="TableSelection, empty">
                <div className="gallery-fill">
                    <TableSelection
                        data={[] as Row[]}
                        columns={COLUMNS}
                        emptyMessage="No items yet"
                        emptyDescription="Items you create appear here."
                    />
                </div>
            </Demo>
            <Demo name="RecordTableSkeleton" wide>
                <div className="gallery-fill">
                    <RecordTableSkeleton columns={COLUMNS} compact={false} selection />
                </div>
            </Demo>
        </>
    );
}

function Records() {
    const [opened, setOpened] = useState<string | null>(null);
    return (
        <>
            <Demo name="RecordList, RecordItem">
                <div className="gallery-fill">
                    <RecordList
                        items={ROWS.slice(0, 3)}
                        onOpen={(row) => setOpened(row.name)}
                        renderItem={(row) => (
                            <RecordItem
                                title={row.name}
                                trailing={<Text color="secondary">{row.updated}</Text>}
                            >
                                <Text color="secondary">{row.owner}</Text>
                            </RecordItem>
                        )}
                    />
                    <Text color="hint">Opened: {opened ?? '—'}</Text>
                </div>
            </Demo>
            <Demo name="RecordListSkeleton">
                <div className="gallery-fill">
                    <RecordListSkeleton />
                </div>
            </Demo>
            <Demo name="ItemCardTwoRows, MetaValue, CardDeleteMenu" wide>
                <div className="gallery-fill">
                    <ItemCardTwoRows
                        leading={<Avatar name="Release bot" icon={BoxIcon} size={32} />}
                        title="Release 1.4.0"
                        badge={<Label theme="success">Shipped</Label>}
                        actions={
                            <CardDeleteMenu
                                onDelete={() => undefined}
                                label="More"
                                deleteLabel="Delete"
                            />
                        }
                        onCardClick={() => undefined}
                    >
                        <MetaValue icon={PersonIcon} value="Ada Lovelace" tooltip="Owner" />
                        <MetaValue icon={FlagIcon} value="12 items" />
                        <MetaValue icon={ActivityIcon} value="2 hours ago" />
                    </ItemCardTwoRows>
                </div>
            </Demo>
            <Demo name="MetaRow, MetaInline">
                <Flex direction="column" gap={6} className="gallery-fill">
                    <MetaRow label="Version" value="1.4.0" />
                    <MetaRow label="Build" value="1339" />
                    <MetaInline label="Channel" value="Beta" />
                </Flex>
            </Demo>
            <Demo name="ItemCardTwoRowsSkeleton">
                <div className="gallery-fill">
                    <ItemCardTwoRowsSkeleton count={2} />
                </div>
            </Demo>
            <Demo name="RowActionsMenu">
                <RowActionsMenu items={ROW_MENU} label="Row actions" />
                <RowActionsMenu items={ROW_MENU} label="Row actions" compact />
            </Demo>
        </>
    );
}

function Loading() {
    const [count, setCount] = useState(20);
    const [fetching, setFetching] = useState(false);
    const [status, setStatus] = useState<string | null>('open');
    const [menu, setMenu] = useState('inbox');
    const loadMore = () => {
        setFetching(true);
        pause().then(
            () => {
                setCount((value) => value + 20);
                setFetching(false);
            },
            setFetching.bind(null, false),
        );
    };
    return (
        <>
            <Demo name="InfiniteListFooter">
                <div className="gallery-fill">
                    <Text color="secondary">{count} items loaded</Text>
                    <InfiniteListFooter
                        count={count}
                        hasMore={count < 60}
                        fetching={fetching}
                        loadMoreError={false}
                        loadMore={loadMore}
                    />
                </div>
            </Demo>
            <Demo name="PullToRefresh">
                <PullToRefresh onRefresh={pause} className="gallery-fill">
                    <Text color="secondary">Pull down on a touch device to refresh.</Text>
                </PullToRefresh>
            </Demo>
            <Demo name="StatusCards" wide>
                <div className="gallery-fill">
                    <StatusCards
                        label="Status"
                        selected={status}
                        onSelect={setStatus}
                        cards={[
                            {id: 'open', label: 'Open', icon: <FlagIcon />, count: 12},
                            {
                                id: 'review',
                                label: 'In review',
                                icon: <ActivityIcon />,
                                count: 4,
                                tone: 'warning',
                            },
                            {
                                id: 'done',
                                label: 'Done',
                                icon: <BoxIcon />,
                                count: 31,
                                tone: 'success',
                            },
                        ]}
                    />
                </div>
            </Demo>
            <Summaries />
            <Demo name="SideMenuButton">
                <Flex direction="column" gap={2} className="gallery-fill">
                    {['inbox', 'archive', 'trash'].map((id) => (
                        <SideMenuButton
                            key={id}
                            active={menu === id}
                            onClick={() => setMenu(id)}
                            left={<Text>{id[0].toUpperCase() + id.slice(1)}</Text>}
                            right={id === 'inbox' ? <Text color="secondary">3</Text> : undefined}
                            destructive={id === 'trash'}
                        />
                    ))}
                </Flex>
            </Demo>
        </>
    );
}

export function Lists() {
    return (
        <Section id="lists" title="Lists and tables">
            <Tables />
            <Records />
            <Loading />
        </Section>
    );
}

/** A summary above a grouped list: the shape of a ledger page. */
function Summaries() {
    return (
        <>
            <Demo name="SummaryCard" wide>
                <div className="gallery-fill">
                    <SummaryCard
                        title="Left to receive in December"
                        value="12 400 ₽"
                        progress={{
                            value: 62,
                            label: 'Received share',
                            tone: 'warning',
                            start: 'Received 20 300 ₽',
                            end: 'of 32 700 ₽',
                        }}
                        lines={[
                            {
                                id: 'late',
                                text: 'Overdue',
                                value: '3 000 ₽',
                                tone: 'danger',
                                icon: FlagIcon,
                            },
                        ]}
                    />
                </div>
            </Demo>
            <Demo name="RecordList title aside" wide>
                <div className="gallery-fill">
                    {['Ada Lovelace', 'Grace Hopper'].map((owner) => (
                        <RecordList
                            key={owner}
                            title={owner}
                            aside="$1,240"
                            items={ROWS.filter((row) => row.owner === owner)}
                            renderItem={(row) => (
                                <RecordItem title={row.name} trailing="$620">
                                    <Text color="secondary">{row.updated}</Text>
                                </RecordItem>
                            )}
                        />
                    ))}
                </div>
            </Demo>
        </>
    );
}
