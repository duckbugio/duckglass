import {Text} from '@duckbug/glass-ui';
import {Page, PageContent, ScrollArea, SearchField, Toolbar} from '@duckbug/glass-ui/page';
import {SettingsGroup, SettingsRow} from '@duckbug/glass-ui/settings';
import {useState} from 'react';
import {useSheet} from '../../src';
import {INVOICES} from './data';
import {invoiceSheet} from './sheets';

/** A list whose rows open their record in a query-addressed sheet. */
export default function InvoicesPage() {
    const sheet = useSheet(invoiceSheet);
    const [query, setQuery] = useState('');
    const shown = INVOICES.filter((invoice) =>
        `${invoice.id} ${invoice.customer}`.toLowerCase().includes(query.toLowerCase()),
    );
    return (
        <Page>
            <Toolbar>
                <SearchField
                    value={query}
                    onValueChange={setQuery}
                    placeholder="Search invoices"
                    onClear={() => setQuery('')}
                />
            </Toolbar>
            <ScrollArea>
                <PageContent>
                    <SettingsGroup>
                        {shown.map((invoice) => (
                            <SettingsRow
                                key={invoice.id}
                                {...sheet.link(invoice.id)}
                                active={sheet.id === invoice.id}
                                left={`#${invoice.id} · ${invoice.customer}`}
                                right={<Text color="secondary">${invoice.amount}</Text>}
                            />
                        ))}
                    </SettingsGroup>
                </PageContent>
            </ScrollArea>
        </Page>
    );
}
