import {icons} from '@duckbugio/glass-icons';
import {t} from '@duckbugio/glass-intl';
import {Flex, Icon, Text, type TextColor, Tooltip} from '@duckbugio/glass-ui';
import type {GlassIcon} from '@duckbugio/glass-icons';
import type {InvoiceStatus} from './data';

/**
 * The state of an invoice as its mark: icon, tone and words. Muted when nothing is expected; a
 * semantic hue, never the accent, when it is (the accent marks what is chosen, not a state).
 */
export const INVOICE_STATUS: Record<
    InvoiceStatus,
    {icon: GlassIcon; tone: TextColor; label: string}
> = {
    draft: {icon: icons.pencil, tone: 'secondary', label: 'status.draft'},
    due: {icon: icons.calendar, tone: 'warning', label: 'status.due'},
    overdue: {icon: icons.triangleAlert, tone: 'danger', label: 'status.overdue'},
    paid: {icon: icons.circleCheck, tone: 'secondary', label: 'status.paid'},
};

/** The row's leading mark: the state, with its words in a tooltip, never a badge. */
export function InvoiceStatusMark({status}: {status: InvoiceStatus}) {
    const {icon, tone, label: key} = INVOICE_STATUS[status];
    const label = t(key);
    return (
        <Tooltip content={label}>
            <Text color={tone} role="img" aria-label={label}>
                <Icon data={icon} size={18} />
            </Text>
        </Tooltip>
    );
}

/** The sheet's lead: the mark and the status in words, in its tone. */
export function InvoiceStatusLead({status}: {status: InvoiceStatus}) {
    const {icon, tone, label} = INVOICE_STATUS[status];
    return (
        <Flex alignItems="center" gap={2}>
            <Text color={tone}>
                <Icon data={icon} size={18} />
            </Text>
            <Text variant="subheader-2" color={tone}>
                {t(label)}
            </Text>
        </Flex>
    );
}
