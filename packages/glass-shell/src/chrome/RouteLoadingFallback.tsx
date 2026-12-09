import {DataFetchError, Loader, useLoadTimedOut} from '@duckbugio/glass-ui';
import type {FC, ReactNode} from 'react';
import {t as kit} from '../kitStrings';

/**
 * A page that is loading: the app's indicator (a spinner by default), and after the kit's load
 * timeout the failed state with Retry instead of a spinner that never ends.
 */
export const RouteLoadingFallback: FC<{insideShell?: boolean; indicator?: ReactNode}> = ({
    insideShell = false,
    indicator,
}) => {
    const className = `dg-route-loading${insideShell ? ' dg-route-loading--inside-shell' : ''}`;
    if (useLoadTimedOut())
        return (
            <div className={className}>
                <DataFetchError fill onRetry={() => window.location.reload()} />
            </div>
        );
    return (
        <div className={className} role="status" aria-label={kit('common.loading')}>
            {indicator ?? <Loader size="l" />}
        </div>
    );
};
