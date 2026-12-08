import {type FC} from 'react';
import {t} from '../../intl';
import {Tooltip} from '../../core';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';

export const RequiredMark: FC = () => (
    <Tooltip content={t('common.requiredField')} openDelay={TOOLTIP_OPEN_DELAY}>
        <span
            aria-label={t('common.requiredField')}
            style={{color: 'var(--dg-text-danger)', marginLeft: 4}}
        >
            *
        </span>
    </Tooltip>
);
