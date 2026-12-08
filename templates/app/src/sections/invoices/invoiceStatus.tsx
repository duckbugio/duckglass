import {icons} from '@duckbug/glass-icons';
import {t} from '@duckbug/glass-intl';
import {Icon, Text, type TextColor, Tooltip} from '@duckbug/glass-ui';
import type {GlassIcon} from '@duckbug/glass-icons';
import type {InvoiceStatus} from './data';

/** The state of an invoice as its mark: icon and tone. Muted when nothing is expected. */
export const INVOICE_STATUS: Record<InvoiceStatus, {icon: GlassIcon; tone: TextColor}> = {
    draft: {icon: icons.pencil, tone: 'secondary'},
    due: {icon: icons.calendar, tone: 'info'},
    overdue: {icon: icons.triangleAlert, tone: 'danger'},
    paid: {icon: icons.circleCheck, tone: 'secondary'},
};

/** The row's leading mark: the state, with its words in a tooltip, never a badge. */
export function InvoiceStatusMark({status}: {status: InvoiceStatus}) {
    const {icon, tone} = INVOICE_STATUS[status];
    const label = t(`status.${status}`);
    return (
        <Tooltip content={label}>
            <Text color={tone} role="img" aria-label={label}>
                <Icon data={icon} size={18} />
            </Text>
        </Tooltip>
    );
}
