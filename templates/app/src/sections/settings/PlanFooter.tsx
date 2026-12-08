import {t} from '@duckbug/glass-intl';
import {Text} from '@duckbug/glass-ui';
import {useInvoiceList} from '../invoices/data';

/** The sidebar's footer extra (desktop web and macOS only): the plan, above the account. */
export function PlanFooter({collapsed}: {collapsed: boolean}) {
    const used = useInvoiceList().invoices.length;
    return collapsed ? null : (
        <Text variant="caption-2" color="secondary">
            {t('footer.plan', {used, limit: 100})}
        </Text>
    );
}
