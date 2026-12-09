import {t} from '@duckbugio/glass-intl';
import {useSheet} from '@duckbugio/glass-shell';
import {Alert, Dialog, Select, TextInput} from '@duckbugio/glass-ui';
import {useState} from 'react';
import {CUSTOMERS, createInvoice} from './data';
import {invoiceSheet} from './sheets';

/**
 * "New invoice": a short form dialog. It stays open until the request ends; a failure is an
 * `Alert` and the values stay; the new draft opens in its sheet.
 */
export function NewInvoiceDialog({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const sheet = useSheet(invoiceSheet);
    const [customer, setCustomer] = useState(CUSTOMERS[0]);
    const [amount, setAmount] = useState('');
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const value = Number(amount);
    const valid = amount.trim() !== '' && Number.isFinite(value) && value > 0;
    const close = (next: boolean) => {
        if (pending) return;
        if (!next) setError(null);
        onOpenChange(next);
    };
    const submit = () => {
        if (!valid || pending) return;
        setPending(true);
        setError(null);
        createInvoice({customer, amount: value}).then(
            (invoice) => {
                setPending(false);
                setAmount('');
                onOpenChange(false);
                sheet.open(invoice.id);
            },
            () => {
                setPending(false);
                setError(t('invoices.createFailed'));
            },
        );
    };
    return (
        <Dialog.Form title={t('invoices.newTitle')} open={open} onOpenChange={close}>
            <Select
                label={t('invoice.customer')}
                value={[customer]}
                options={CUSTOMERS.map((name) => ({value: name, content: name}))}
                onUpdate={([next]) => next && setCustomer(next)}
            />
            <TextInput
                label={t('invoice.amount')}
                placeholder={t('invoice.amountPlaceholder')}
                inputMode="decimal"
                value={amount}
                onUpdate={setAmount}
                onKeyDown={(event) => event.key === 'Enter' && submit()}
            />
            {error ? <Alert theme="danger" message={error} /> : null}
            <Dialog.Footer
                textButtonCancel={t('common.cancel')}
                onClickButtonCancel={() => close(false)}
                textButtonApply={t('invoices.createAction')}
                propsButtonApply={{disabled: !valid}}
                onClickButtonApply={submit}
                loading={pending}
            />
        </Dialog.Form>
    );
}
