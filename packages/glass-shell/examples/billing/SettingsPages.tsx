import {Switch, Text} from '@duckbug/glass-ui';
import {
    SettingsGroup,
    SettingsHub,
    SettingsIdentity,
    SettingsRow,
} from '@duckbug/glass-ui/settings';
import {useState} from 'react';
import {useParams} from 'react-router';
import {useSpaLinkProps} from '../../src';
import {SETTINGS_PAGES, type SettingsPageId, isSettingsPage} from './data';

/** The settings hub: rows that push a nested page with Back. */
export function SettingsHubPage() {
    const link = useSpaLinkProps();
    return (
        <SettingsHub>
            <SettingsIdentity name="Ada Lovelace" subtitle="ada@example.com" />
            <SettingsGroup title="Workspace">
                {(Object.keys(SETTINGS_PAGES) as SettingsPageId[]).map((id) => (
                    <SettingsRow key={id} {...link(`/settings/${id}`)} left={SETTINGS_PAGES[id]} />
                ))}
            </SettingsGroup>
        </SettingsHub>
    );
}

/** A nested settings page: Back and the edge swipe return to the hub. */
export function SettingsDetailPage() {
    const {page} = useParams();
    const [on, setOn] = useState(true);
    if (!isSettingsPage(page)) return <Text>Unknown page.</Text>;
    return (
        <SettingsHub>
            <SettingsGroup title={SETTINGS_PAGES[page]}>
                <SettingsRow left="Email me" right={<Switch checked={on} onUpdate={setOn} />} />
                <SettingsRow left="Language" right={<Text color="secondary">English</Text>} />
            </SettingsGroup>
        </SettingsHub>
    );
}

export function AccountPage() {
    return (
        <SettingsHub>
            <SettingsIdentity name="Ada Lovelace" subtitle="ada@example.com" />
            <SettingsGroup>
                <SettingsRow left="Sign out" destructive onClick={() => undefined} />
            </SettingsGroup>
        </SettingsHub>
    );
}
