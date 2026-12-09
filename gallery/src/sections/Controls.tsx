import {
    Button,
    Checkbox,
    ChoiceItem,
    CopyInput,
    CopyTextButton,
    DebouncedTextInput,
    Disclosure,
    DiscreteSlider,
    FieldHelp,
    Flex,
    FloatingTooltip,
    IconButton,
    InputWithClear,
    NativeTextInput,
    OutlineGlowInput,
    Pagination,
    PaginationWithControls,
    Pressable,
    Radio,
    RadioGroup,
    RangeSlider,
    SegmentedRadioGroup,
    Select,
    Slider,
    Stepper,
    Switch,
    SwitchGroup,
    Tab,
    TabList,
    Text,
    TextArea,
    TextAreaWithClear,
    TextInput,
    Tooltip,
} from '@duckbugio/glass-ui';
import {DatePicker} from '@duckbugio/glass-ui/date-picker';
import {useState} from 'react';

import {FlagIcon, GlobeIcon} from '../icons';
import {Demo, Section} from '../Section';

const TONES = ['primary', 'secondary', 'tinted', 'success', 'ghost', 'danger'] as const;

const SELECT_OPTIONS = [
    {value: 'open', content: 'Open', icon: FlagIcon},
    {value: 'progress', content: 'In progress'},
    {value: 'done', content: 'Done'},
    {value: 'web', content: 'Web', icon: GlobeIcon},
];

const DENSITY = [
    {value: 'compact', label: 'Compact'},
    {value: 'regular', label: 'Regular'},
    {value: 'roomy', label: 'Roomy'},
] as const;

function Buttons() {
    return (
        <>
            <Demo name="Button tones" wide>
                {TONES.map((tone) => (
                    <Button key={tone} tone={tone}>
                        {tone}
                    </Button>
                ))}
                <Button disabled>Disabled</Button>
                <Button loading>Loading</Button>
            </Demo>
            <Demo name="Button sizes and icons">
                <Button size="sm" icon="plus">
                    Small
                </Button>
                <Button size="md" icon="send">
                    Medium
                </Button>
                <Button size="lg" tone="secondary" icon="search">
                    Large
                </Button>
                <Button fullWidth tone="tinted">
                    Full width
                </Button>
            </Demo>
            <Demo name="IconButton, Pressable, ChoiceItem">
                <IconButton icon="more" label="More" />
                <IconButton icon="plus" label="Add" tone="primary" />
                <IconButton icon="trash" label="Delete" tone="danger" />
                <IconButton icon="star" label="Favourite" active />
                <Pressable onClick={() => undefined}>Pressable area</Pressable>
                <ChoiceItem className="gallery-choice" selected>
                    Selected choice
                </ChoiceItem>
                <ChoiceItem className="gallery-choice">Choice</ChoiceItem>
            </Demo>
        </>
    );
}

function Toggles() {
    const [checked, setChecked] = useState(true);
    const [on, setOn] = useState(true);
    const [radio, setRadio] = useState('b');
    const [segment, setSegment] = useState<'day' | 'week' | 'month'>('week');
    return (
        <>
            <Demo name="Checkbox, Switch">
                <Checkbox checked={checked} onUpdate={setChecked} content="Checkbox" />
                <Checkbox indeterminate content="Indeterminate" />
                <Checkbox disabled content="Disabled" />
                <Switch checked={on} onUpdate={setOn} content="Switch" />
                <Switch disabled content="Disabled" />
            </Demo>
            <Demo name="SwitchGroup">
                <div className="gallery-fill">
                    <SwitchGroup title="Notifications" hint="Sent to this device only.">
                        <Switch defaultChecked content="Mentions" />
                        <Switch content="Every message" />
                    </SwitchGroup>
                </div>
            </Demo>
            <Demo name="RadioGroup, Radio">
                <RadioGroup value={radio} onUpdate={setRadio}>
                    <Radio value="a" content="First" />
                    <Radio value="b" content="Second" />
                    <Radio value="c" content="Third" disabled />
                </RadioGroup>
            </Demo>
            <Demo name="SegmentedRadioGroup">
                <SegmentedRadioGroup
                    value={segment}
                    onUpdate={setSegment}
                    options={[
                        {value: 'day', content: 'Day'},
                        {value: 'week', content: 'Week'},
                        {value: 'month', content: 'Month'},
                    ]}
                />
            </Demo>
        </>
    );
}

function Sliders() {
    const [value, setValue] = useState(40);
    const [range, setRange] = useState(3);
    const [density, setDensity] = useState<(typeof DENSITY)[number]['value']>('regular');
    return (
        <>
            <Demo name="Slider">
                <div className="gallery-fill">
                    <Slider
                        value={value}
                        onUpdate={setValue}
                        min={0}
                        max={100}
                        aria-label="Volume"
                    />
                </div>
            </Demo>
            <Demo name="RangeSlider">
                <div className="gallery-fill">
                    <RangeSlider
                        label="Retries"
                        value={range}
                        min={0}
                        max={10}
                        onUpdate={setRange}
                        valueLabel={`${range} times`}
                        description="How often a failed job runs again."
                    />
                </div>
            </Demo>
            <Demo name="DiscreteSlider">
                <div className="gallery-fill">
                    <DiscreteSlider
                        label="Density"
                        options={[...DENSITY]}
                        value={density}
                        onUpdate={setDensity}
                    />
                </div>
            </Demo>
        </>
    );
}

function Fields() {
    const [text, setText] = useState('Hello');
    const [note, setNote] = useState('A longer note\nacross lines.');
    const [debounced, setDebounced] = useState('');
    const [nativeText, setNativeText] = useState('');
    return (
        <>
            <Demo name="TextInput">
                <Flex direction="column" gap={8} className="gallery-fill">
                    <TextInput
                        label="Name"
                        placeholder="Your name"
                        value={text}
                        onUpdate={setText}
                        hasClear
                    />
                    <TextInput placeholder="With an error" error="This field is required" />
                    <TextInput placeholder="Disabled" disabled />
                </Flex>
            </Demo>
            <Demo name="TextArea">
                <div className="gallery-fill">
                    <TextArea label="Notes" value={note} onUpdate={setNote} minRows={3} />
                </div>
            </Demo>
            <Demo name="InputWithClear, TextAreaWithClear">
                <Flex direction="column" gap={8} className="gallery-fill">
                    <InputWithClear
                        value={text}
                        onUpdate={setText}
                        onClear={() => setText('')}
                        optional
                    />
                    <TextAreaWithClear
                        value={note}
                        onUpdate={setNote}
                        onClear={() => setNote('')}
                    />
                </Flex>
            </Demo>
            <Demo name="DebouncedTextInput, NativeTextInput">
                <Flex direction="column" gap={8} className="gallery-fill">
                    <DebouncedTextInput
                        value={debounced}
                        onCommit={setDebounced}
                        placeholder="Commits after a pause"
                    />
                    <Text color="secondary">Committed: {debounced || '—'}</Text>
                    <NativeTextInput
                        label="Title"
                        placeholder="A short title"
                        value={nativeText}
                        onUpdate={setNativeText}
                        onSubmit={setNativeText}
                        maxLength={80}
                    />
                </Flex>
            </Demo>
        </>
    );
}

function Pickers() {
    const [selected, setSelected] = useState<string[]>(['open']);
    const [many, setMany] = useState<string[]>(['open', 'web']);
    return (
        <>
            <Demo name="OutlineGlowInput">
                <OutlineGlowInput
                    className="gallery-fill"
                    placeholder="Ask anything"
                    state="typing"
                />
            </Demo>
            <Demo name="CopyInput, CopyTextButton, FieldHelp">
                <Flex direction="column" gap={8} className="gallery-fill">
                    <CopyInput label="Token" value="dg_live_example_value" />
                    <Flex gap={8} alignItems="center">
                        <CopyTextButton getText={() => 'copied text'} label="Copy text" />
                        <Text>Endpoint</Text>
                        <FieldHelp
                            title="Endpoint"
                            env="API_URL"
                            description="Where requests are sent."
                        />
                    </Flex>
                </Flex>
            </Demo>
            <Demo name="Select">
                <Flex direction="column" gap={8} className="gallery-fill">
                    <Select
                        options={SELECT_OPTIONS}
                        value={selected}
                        onUpdate={setSelected}
                        placeholder="Status"
                    />
                    <Select
                        options={SELECT_OPTIONS}
                        value={many}
                        onUpdate={setMany}
                        multiple
                        filterable
                        filterSheet
                        hasClear
                        placeholder="Several"
                    />
                </Flex>
            </Demo>
            <Demo name="DatePicker">
                <DatePicker placeholder="Pick a date" />
            </Demo>
        </>
    );
}

function Navigation() {
    const [tab, setTab] = useState('overview');
    const [step, setStep] = useState<string | undefined>('details');
    const [page, setPage] = useState(2);
    const [pageSize, setPageSize] = useState(20);
    return (
        <>
            <Demo name="TabList, Tab">
                <TabList value={tab} onUpdate={setTab} aria-label="Sections">
                    <Tab
                        value="overview"
                        selected={tab === 'overview'}
                        onClick={() => setTab('overview')}
                    >
                        Overview
                    </Tab>
                    <Tab
                        value="activity"
                        selected={tab === 'activity'}
                        onClick={() => setTab('activity')}
                    >
                        Activity
                    </Tab>
                    <Tab
                        value="settings"
                        selected={tab === 'settings'}
                        onClick={() => setTab('settings')}
                    >
                        Settings
                    </Tab>
                </TabList>
            </Demo>
            <Demo name="Stepper">
                <Stepper value={step} onUpdate={setStep}>
                    <Stepper.Item id="account">Account</Stepper.Item>
                    <Stepper.Item id="details">Details</Stepper.Item>
                    <Stepper.Item id="review">Review</Stepper.Item>
                </Stepper>
            </Demo>
            <Demo name="Pagination, PaginationWithControls" wide>
                <Flex direction="column" gap={12} className="gallery-fill">
                    <Pagination page={page} pageSize={pageSize} total={240} onUpdate={setPage} />
                    <PaginationWithControls
                        page={page}
                        pageSize={pageSize}
                        total={240}
                        onPageChange={setPage}
                        onPageSizeChange={setPageSize}
                    />
                </Flex>
            </Demo>
            <Demo name="Disclosure">
                <Disclosure summary="More details">
                    <Text>Hidden until the summary is pressed.</Text>
                </Disclosure>
            </Demo>
            <Demo name="Tooltip, FloatingTooltip">
                <Tooltip content="A tooltip">
                    <Button tone="secondary">Hover me</Button>
                </Tooltip>
                <FloatingTooltip content="A floating tooltip">
                    <Text>Hover this text</Text>
                </FloatingTooltip>
            </Demo>
        </>
    );
}

export function Controls() {
    return (
        <Section id="controls" title="Controls">
            <Buttons />
            <Toggles />
            <Sliders />
            <Fields />
            <Pickers />
            <Navigation />
        </Section>
    );
}
