import {Button, Flex, Switch, Text, useNavigation} from '@duckbug/glass-ui';
import {
    SettingsGroup,
    SettingsHub,
    SettingsIdentity,
    SettingsRow,
} from '@duckbug/glass-ui/settings';
import {useState} from 'react';
import {useParams, useSearchParams} from 'react-router';
import {useSpaLinkProps} from '../../src';
import {
    INVOICE_SETTINGS,
    type InvoiceSettingsId,
    SETTINGS_PAGES,
    type SettingsPageId,
    isInvoiceSettings,
    isSettingsPage,
    signIn,
    signOut,
} from './data';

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

/**
 * A nested settings page: Back and the edge swipe return to the hub. The header already names
 * the page, so its group has no heading of its own.
 */
export function SettingsDetailPage() {
    const {page} = useParams();
    const [on, setOn] = useState(true);
    if (!isSettingsPage(page)) return <Text>Unknown page.</Text>;
    return (
        <SettingsHub>
            <SettingsGroup>
                <SettingsRow left="Email me" right={<Switch checked={on} onUpdate={setOn} />} />
                <SettingsRow left="Language" right={<Text color="secondary">English</Text>} />
            </SettingsGroup>
        </SettingsHub>
    );
}

/**
 * The invoice settings, a settings-layer route: the gear on the Invoices page opens it in a
 * compact sheet over the list; its rows move inside the layer, and one Back closes it.
 */
export function InvoiceSettingsPage() {
    const {page} = useParams();
    const link = useSpaLinkProps();
    const [reminders, setReminders] = useState(true);
    if (isInvoiceSettings(page))
        return (
            <SettingsHub>
                <SettingsGroup>
                    {page === 'reminders' ? (
                        <SettingsRow
                            left="Remind customers of due invoices"
                            right={<Switch checked={reminders} onUpdate={setReminders} />}
                        />
                    ) : (
                        <SettingsRow
                            left="Next number"
                            right={<Text color="secondary">1064</Text>}
                        />
                    )}
                </SettingsGroup>
                <SettingsGroup>
                    <SettingsRow {...link('/invoices/settings')} left="All invoice settings" />
                </SettingsGroup>
            </SettingsHub>
        );
    return (
        <SettingsHub>
            <SettingsGroup>
                {(Object.keys(INVOICE_SETTINGS) as InvoiceSettingsId[]).map((id) => (
                    <SettingsRow
                        key={id}
                        {...link(`/invoices/settings/${id}`)}
                        left={INVOICE_SETTINGS[id]}
                    />
                ))}
            </SettingsGroup>
        </SettingsHub>
    );
}

export function AccountPage() {
    return (
        <SettingsHub>
            <SettingsIdentity name="Ada Lovelace" subtitle="ada@example.com" />
            <SettingsGroup>
                <SettingsRow left="Sign out" destructive onClick={signOut} />
            </SettingsGroup>
        </SettingsHub>
    );
}

/** The standalone sign-in page: no chrome; signing in returns to where the visitor was going. */
export function LoginPage() {
    const [params] = useSearchParams();
    const navigation = useNavigation();
    return (
        <Flex direction="column" gap={16} style={{maxWidth: 360, margin: '96px auto', padding: 24}}>
            <Text variant="header-1">Billing</Text>
            <Text color="secondary">Sign in to see your invoices.</Text>
            <Button
                onClick={() => {
                    signIn();
                    navigation.navigate(params.get('returnTo') ?? '/', {replace: true});
                }}
            >
                Sign in as Ada
            </Button>
        </Flex>
    );
}

/** The sidebar's footer extra: the plan, a quiet line above the account. */
export function PlanFooter({collapsed}: {collapsed: boolean}) {
    return collapsed ? null : (
        <Text variant="caption-2" color="secondary">
            Free plan · 24 of 100 invoices
        </Text>
    );
}
