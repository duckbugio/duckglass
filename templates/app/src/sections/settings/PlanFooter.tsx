import {t} from '@duckbugio/glass-intl';
import {Text} from '@duckbugio/glass-ui';
import {useInvoiceSummary} from '../invoices/data';

/** The sidebar's footer extra (desktop web and macOS only): the plan, above the account. */
export function PlanFooter({collapsed}: {collapsed: boolean}) {
    const {status, total} = useInvoiceSummary();
    return collapsed || status !== 'ready' ? null : (
        <Text variant="caption-2" color="secondary">
            {t('footer.plan', {used: total, limit: 100})}
        </Text>
    );
}
