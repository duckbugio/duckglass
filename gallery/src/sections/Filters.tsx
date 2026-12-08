import {Button, Flex, Text} from '@duckbug/glass-ui';
import {
    CompactFiltersHeader,
    type DateRange,
    FILTER_ICONS,
    FilterDateRange,
    type FilterFacet,
    FilterFacetMenus,
    FilterOptionRow,
    FilterOptionsSkeleton,
    FilterPersonOption,
    FilterSelect,
    FilterSheet,
    FilterShortcutStoreContext,
    FilterShortcuts,
    FilterStory,
    Filters,
    type SavedShortcut,
    type UseSavedShortcuts,
    filterShortcuts,
} from '@duckbug/glass-ui/filters';
import {useState} from 'react';

import {Demo, Section} from '../Section';

const STATUS = [
    {value: 'open', content: 'Open'},
    {value: 'review', content: 'In review'},
    {value: 'done', content: 'Done'},
];

const PEOPLE = [
    {value: 'ada', content: <FilterPersonOption name="Ada Lovelace" />, searchText: 'Ada Lovelace'},
    {
        value: 'grace',
        content: <FilterPersonOption name="Grace Hopper" />,
        searchText: 'Grace Hopper',
    },
    {value: 'alan', content: <FilterPersonOption name="Alan Turing" />, searchText: 'Alan Turing'},
];

/** An in-memory shortcut store: an app keeps these on its server. */
const useMemoryShortcuts: UseSavedShortcuts = (scope) => {
    const [saved, setSaved] = useState<SavedShortcut[]>([]);
    return {
        saved,
        loadStatus: 'success',
        refresh: async () => undefined,
        saving: false,
        failed: false,
        saveShortcut: async (item) => {
            setSaved((current) => [
                ...current.filter((s) => s.id !== item.id),
                {...item, scope: item.scope ?? scope},
            ]);
            return true;
        },
        remove: async (item) => setSaved((current) => current.filter((s) => s.id !== item.id)),
    };
};

function FacetsDemo() {
    const [status, setStatus] = useState<string[]>(['open']);
    const [people, setPeople] = useState<string[]>([]);
    const [range, setRange] = useState<DateRange>({timeFrom: null, timeTo: null});
    const current = {status, people};
    const facets: FilterFacet[] = [
        {
            id: 'status',
            label: 'Status',
            icon: FILTER_ICONS.status,
            value: status,
            active: status.length > 0,
            options: STATUS,
            onChange: setStatus,
            onClear: () => setStatus([]),
        },
        {
            id: 'people',
            label: 'People',
            icon: FILTER_ICONS.people,
            value: people,
            active: people.length > 0,
            options: PEOPLE,
            onChange: setPeople,
            onClear: () => setPeople([]),
            searchable: true,
        },
    ];
    const activeCount = status.length + people.length + (range.timeFrom ? 1 : 0);
    const reset = () => {
        setStatus([]);
        setPeople([]);
        setRange({timeFrom: null, timeTo: null});
    };
    const shortcuts = filterShortcuts({
        scope: ['gallery', 'items'],
        current,
        defaults: {status: [], people: []},
        builtInShortcuts: [{name: 'Open items', filters: {status: ['open'], people: []}}],
        apply: (next) => {
            setStatus(next.status);
            setPeople(next.people);
        },
        reset,
    });
    return (
        <>
            <Demo name="Filters, FilterFacetMenus, FilterShortcuts" wide>
                <div className="gallery-fill">
                    <Filters
                        activeCount={activeCount}
                        onClear={reset}
                        leading={<FilterShortcuts config={shortcuts} />}
                    >
                        <FilterFacetMenus facets={facets} />
                    </Filters>
                </div>
            </Demo>
            <Demo name="FilterDateRange">
                <FilterDateRange
                    timeFrom={range.timeFrom}
                    timeTo={range.timeTo}
                    onChange={setRange}
                />
            </Demo>
            <Demo name="CompactFiltersHeader">
                <div className="gallery-fill">
                    <CompactFiltersHeader hasFilters={activeCount > 0} onReset={reset} />
                </div>
            </Demo>
        </>
    );
}

function PartsDemo() {
    const [level, setLevel] = useState<string[]>([]);
    const [checked, setChecked] = useState(true);
    const [sheet, setSheet] = useState(false);
    return (
        <>
            <Demo name="FilterSelect">
                <FilterSelect
                    filterName="level"
                    triggerLabel="Level"
                    options={[
                        {value: 'error', content: 'Error'},
                        {value: 'warning', content: 'Warning'},
                        {value: 'info', content: 'Info'},
                    ]}
                    value={level}
                    onUpdate={setLevel}
                    multiple
                    onClear={() => setLevel([])}
                />
            </Demo>
            <Demo name="FilterOptionRow, FilterPersonOption">
                <Flex direction="column" className="gallery-fill">
                    <FilterOptionRow option={STATUS[0]} checked={checked} onChange={setChecked} />
                    <FilterOptionRow
                        option={PEOPLE[1]}
                        checked={false}
                        onChange={() => undefined}
                    />
                </Flex>
            </Demo>
            <Demo name="FilterOptionsSkeleton">
                <div className="gallery-fill">
                    <FilterOptionsSkeleton />
                </div>
            </Demo>
            <Demo name="FilterSheet">
                <Button tone="secondary" onClick={() => setSheet(true)}>
                    Open filter sheet
                </Button>
                <FilterSheet
                    open={sheet}
                    title="Filters"
                    onClose={() => setSheet(false)}
                    onClear={() => undefined}
                >
                    <div style={{padding: 16}}>
                        <Text>Filter fields go here on a phone.</Text>
                    </div>
                </FilterSheet>
            </Demo>
            <Demo name="FilterStory (kit catalog example)" wide>
                <FilterStory />
            </Demo>
        </>
    );
}

export function FiltersSection() {
    return (
        <FilterShortcutStoreContext.Provider value={useMemoryShortcuts}>
            <Section id="filters" title="Filters">
                <FacetsDemo />
                <PartsDemo />
            </Section>
        </FilterShortcutStoreContext.Provider>
    );
}
