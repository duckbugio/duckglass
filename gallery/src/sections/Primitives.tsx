import {
    ActionIsland,
    Alert,
    AppIcon,
    Avatar,
    AvatarMark,
    AvatarStack,
    Box,
    Button,
    Card,
    CompactTags,
    Divider,
    DragHandleIcon,
    EnabledIndicator,
    Flex,
    Icon,
    Label,
    Link,
    Loader,
    Progress,
    RequiredMark,
    ShortcutHint,
    Skeleton,
    Spin,
    StatusDot,
    Text,
} from '@duckbugio/glass-ui';

import {BoxIcon, GlobeIcon, RocketIcon} from '../icons';
import {Demo, Section} from '../Section';

const PEOPLE = [
    {id: 'a', name: 'Ada Lovelace'},
    {id: 'b', name: 'Grace Hopper'},
    {id: 'c', name: 'Alan Turing'},
    {id: 'd', name: 'Edsger Dijkstra'},
    {id: 'e', name: 'Barbara Liskov'},
];

function Basics() {
    return (
        <>
            <Demo name="Text">
                <Flex direction="column" gap={4}>
                    <Text variant="header-1">Header</Text>
                    <Text variant="subheader-2">Subheader</Text>
                    <Text>Body text in the primary colour.</Text>
                    <Text color="secondary">Secondary text</Text>
                    <Text color="hint">Hint text</Text>
                </Flex>
            </Demo>
            <Demo name="Card, Box, Divider">
                <Card padding="none" className="gallery-fill">
                    <Box style={{padding: 12}}>Card content</Box>
                    <Divider />
                    <Box style={{padding: 12}}>Below the divider</Box>
                </Card>
            </Demo>
            <Demo name="Icon, AppIcon, DragHandleIcon">
                <Icon data={RocketIcon} size={20} />
                <Icon data={BoxIcon} size={20} />
                <Icon data={GlobeIcon} size={20} />
                <AppIcon name="star" />
                <AppIcon name="sparkles" />
                <AppIcon name="folder" />
                <AppIcon name="trash" />
                <DragHandleIcon />
            </Demo>
            <Demo name="Label">
                <Label>Default</Label>
                <Label theme="info">Info</Label>
                <Label theme="success">Success</Label>
                <Label theme="warning">Warning</Label>
                <Label theme="danger">Danger</Label>
                <Label theme="utility" icon={<AppIcon name="clock" size={12} />}>
                    With icon
                </Label>
            </Demo>
            <Demo name="Alert">
                <Flex direction="column" gap={8} className="gallery-fill">
                    <Alert theme="info" title="Heads up" message="Something worth knowing." />
                    <Alert theme="danger" title="Failed" message="The request did not finish." />
                </Flex>
            </Demo>
            <Demo name="Link">
                <Link href="#primitives">A link</Link>
                <Link href="#primitives" view="secondary">
                    Secondary link
                </Link>
            </Demo>
            <Demo name="Loader, Spin, Progress, Skeleton">
                <Loader size="s" />
                <Spin size="m" />
                <Progress value={62} className="gallery-fill" aria-label="Upload" />
                <Skeleton style={{width: 160, height: 14}} />
            </Demo>
        </>
    );
}

function People() {
    return (
        <>
            <Demo name="Avatar, AvatarMark, AvatarStack">
                <Avatar name="Ada Lovelace" size={32} />
                <Avatar name="Build bot" icon={RocketIcon} size={32} />
                <AvatarMark name="Grace Hopper" state="running" label="Working" size={32} />
                <AvatarMark name="Alan Turing" state="attention" label="Needs input" size={32} />
                <AvatarMark name="Edsger Dijkstra" state="error" label="Failed" size={32} />
                <AvatarStack items={PEOPLE} size={24} max={3} />
            </Demo>
            <Demo name="CompactTags">
                <CompactTags
                    tags={['frontend', 'design', 'release', 'a-very-long-tag-name', 'ios']}
                    maxVisible={3}
                />
            </Demo>
            <Demo name="StatusDot, EnabledIndicator, RequiredMark">
                <StatusDot connected />
                <StatusDot connected={false} />
                <EnabledIndicator enabled />
                <EnabledIndicator enabled={false} />
                <Text>
                    Required field
                    <RequiredMark />
                </Text>
            </Demo>
            <Demo name="ShortcutHint">
                <ShortcutHint keys={['mod', 'B']}>
                    <Button tone="secondary">Toggle sidebar</Button>
                </ShortcutHint>
            </Demo>
            <Demo name="ActionIsland">
                <ActionIsland>
                    <Button tone="ghost" icon="pencil">
                        Edit
                    </Button>
                    <Button tone="ghost" icon="trash">
                        Delete
                    </Button>
                </ActionIsland>
            </Demo>
        </>
    );
}

export function Primitives() {
    return (
        <Section id="primitives" title="Primitives">
            <Basics />
            <People />
        </Section>
    );
}
