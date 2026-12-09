import {Text} from '@duckbugio/glass-ui';
import {CreateButton, Page, PageContent, ScrollArea, Toolbar} from '@duckbugio/glass-ui/page';
import {SettingsGroup, SettingsRow} from '@duckbugio/glass-ui/settings';
import {CUSTOMERS} from './data';

/**
 * A list below a section's root, opened from the account: its toolbar has only a create button,
 * so on a desktop the shell's Back and title lead the row; the phone shows them in its header.
 */
export default function ContactsPage() {
    return (
        <Page>
            <Toolbar>
                <CreateButton label="New contact" onClick={() => undefined} />
            </Toolbar>
            <ScrollArea>
                <PageContent>
                    <SettingsGroup>
                        {CUSTOMERS.map((name) => (
                            <SettingsRow
                                key={name}
                                left={name}
                                right={<Text color="secondary">Customer</Text>}
                            />
                        ))}
                    </SettingsGroup>
                </PageContent>
            </ScrollArea>
        </Page>
    );
}
