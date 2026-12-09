import {t} from '@duckbugio/glass-intl';
import {useSpaLinkProps} from '@duckbugio/glass-shell';
import {Switch, Text} from '@duckbugio/glass-ui';
import {SettingsGroup, SettingsHub, SettingsRow} from '@duckbugio/glass-ui/settings';
import {useState} from 'react';
import {useParams} from 'react-router';
import {INVOICE_SETTINGS, isInvoiceSettings} from './data';

/**
 * The invoice settings, a settings-layer route: the gear on the Invoices page opens it in a
 * compact sheet over the list; its rows move inside the layer, and one Back closes it.
 */
export default function InvoiceSettingsPage() {
    const {page} = useParams();
    const link = useSpaLinkProps();
    const [reminders, setReminders] = useState(true);
    if (!isInvoiceSettings(page))
        return (
            <SettingsHub>
                <SettingsGroup>
                    {Object.entries(INVOICE_SETTINGS).map(([id, title]) => (
                        <SettingsRow
                            key={id}
                            {...link(`/invoices/settings/${id}`)}
                            left={t(title)}
                        />
                    ))}
                </SettingsGroup>
            </SettingsHub>
        );
    return (
        <SettingsHub>
            <SettingsGroup>
                {page === 'reminders' ? (
                    <SettingsRow
                        left={t('invoiceSettings.remind')}
                        showChevron={false}
                        right={<Switch checked={reminders} onUpdate={setReminders} />}
                    />
                ) : (
                    <SettingsRow
                        left={t('invoiceSettings.nextNumber')}
                        showChevron={false}
                        right={<Text color="secondary">1064</Text>}
                    />
                )}
            </SettingsGroup>
        </SettingsHub>
    );
}
