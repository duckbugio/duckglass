import {t} from '@duckbug/glass-intl';
import {useSheet} from '@duckbug/glass-shell';
import {Dialog, Select, TextInput} from '@duckbug/glass-ui';
import {useState} from 'react';
import {CUSTOMERS, createInvoice} from './data';
import {invoiceSheet} from './sheets';

/** "New invoice": a short form dialog; the new draft opens in its sheet. */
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
    const value = Number(amount);
    const valid = amount.trim() !== '' && Number.isFinite(value) && value > 0;
    const submit = () => {
        if (!valid) return;
        onOpenChange(false);
        setAmount('');
        createInvoice({customer, amount: value}).then((invoice) => sheet.open(invoice.id));
    };
    return (
        <Dialog.Form title={t('invoices.create')} open={open} onOpenChange={onOpenChange}>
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
            <Dialog.Footer
                textButtonCancel={t('common.cancel')}
                onClickButtonCancel={() => onOpenChange(false)}
                textButtonApply={t('invoices.createAction')}
                propsButtonApply={{disabled: !valid}}
                onClickButtonApply={submit}
            />
        </Dialog.Form>
    );
}
