import {useRef} from 'react';
import {useNativeGlassControl} from '../../native/useNativeGlassControl';
import {IconButton} from '../../core/Button';
import {t} from '../../intl';
import {FunnelXmark} from '../../lib/icons';
import {Icon, Tooltip} from '../../core';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {useFilterControlSheet} from '../FilterSheet';
import {useMobileToolbarScope} from '../../layout/toolbarContext';
import './CompactFiltersHeader.scss';

export const CompactFiltersHeader = ({
    onReset,
    hasFilters,
}: {
    onReset: () => void;
    hasFilters: boolean;
}) => {
    // Toolbar rails reset from the shortcuts menu, like every other toolbar.
    const rail = [useMobileToolbarScope(), useFilterControlSheet()].some(Boolean);
    return (
        <div className="dg-compact-filters__header">
            <h3>{t('projectObservability.filters')}</h3>
            {hasFilters && !rail ? <ResetFilters onReset={onReset} /> : null}
        </div>
    );
};

function ResetFilters({onReset}: {onReset: () => void}) {
    const anchor = useRef<HTMLButtonElement>(null);
    const label = t('logs.filters.reset');
    const native = useNativeGlassControl(anchor, {
        filterRail: true,
        label,
        symbol: 'line.3.horizontal.decrease.circle',
        onActivate: onReset,
    });
    return (
        <Tooltip content={label} openDelay={TOOLTIP_OPEN_DELAY}>
            <IconButton
                ref={anchor}
                {...native}
                size="sm"
                type="button"
                className="dg-compact-filters__reset"
                onClick={onReset}
                aria-label={label}
            >
                <Icon data={FunnelXmark} size={18} />
            </IconButton>
        </Tooltip>
    );
}
