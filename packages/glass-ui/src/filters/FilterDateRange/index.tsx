import {type RefObject, useId, useRef, useState} from 'react';
import {Calendar, ChevronDown, FunnelXmark} from '../../lib/icons';
import {Tooltip} from '../../core';
import {FilterPopover, useFilterSheet} from '../FilterSheet';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {t} from '../../intl';
import {useNativeGlassControl} from '../../native/useNativeGlassControl';
import {type DateRange, dateLabel, dayKey} from './calendar';
import {RangeCalendar} from './RangeCalendar';
import {useMobileToolbarScope} from '../../layout/toolbarContext';
import '../FilterSelect/FilterSelect.scss';
import './FilterDateRange.scss';

export type {DateRange} from './calendar';
type Props = DateRange & {onChange: (range: DateRange) => void};
const rangeLabel = ({timeFrom, timeTo}: DateRange) => {
    if (timeFrom === null && timeTo === null) return t('filters.period');
    const format = (value: number | null) =>
        value === null
            ? '…'
            : dateLabel(dayKey(value), {day: '2-digit', month: '2-digit', year: '2-digit'});
    if (timeFrom !== null && timeTo !== null && dayKey(timeFrom) === dayKey(timeTo))
        return format(timeFrom);
    return `${format(timeFrom)} – ${format(timeTo)}`;
};
export const FilterDateRange = ({timeFrom, timeTo, onChange}: Props) => {
    const sheet = useFilterSheet();
    const title = t('filters.period');
    const anchorRef = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const id = useId();
    const active = timeFrom !== null || timeTo !== null;
    const close = () => setOpen(false);
    const choose = (range: DateRange) => {
        onChange(range);
        close();
    };
    const label = rangeLabel({timeFrom, timeTo});
    const native = useDateRangeTrigger(anchorRef, label, title, active, () =>
        setOpen((current) => !current),
    );
    return (
        <div
            className={`dg-filter-select dg-filter-field ${active ? 'dg-filter-field--active' : ''}`}
        >
            <Tooltip content={label} anchorSelector="button" openDelay={TOOLTIP_OPEN_DELAY}>
                <button
                    ref={anchorRef}
                    {...native}
                    type="button"
                    className="dg-filter-select__trigger"
                    data-layout-debug-control="date-range"
                    aria-label={title}
                    aria-expanded={open}
                    aria-controls={open ? id : undefined}
                    aria-haspopup="dialog"
                    onClick={() => setOpen(!open)}
                >
                    <Calendar size={16} />
                    <span>{label}</span>
                    <ChevronDown size={14} />
                </button>
            </Tooltip>
            <FilterPopover
                title={title}
                open={open}
                anchorRef={anchorRef}
                onClose={close}
                className="dg-date-range"
                focusOnOpen
                restoreFocus
            >
                <div
                    id={id}
                    className="dg-date-range__content"
                    {...(sheet ? {} : {role: 'dialog', 'aria-label': title})}
                >
                    <div className="dg-date-range__heading">
                        <strong hidden={sheet}>{title}</strong>
                        {active ? (
                            <Tooltip content={t('common.clear')} openDelay={TOOLTIP_OPEN_DELAY}>
                                <button
                                    type="button"
                                    aria-label={t('common.clear')}
                                    onClick={() => choose({timeFrom: null, timeTo: null})}
                                >
                                    <FunnelXmark size={16} />
                                </button>
                            </Tooltip>
                        ) : null}
                    </div>
                    {open ? (
                        <RangeCalendar timeFrom={timeFrom} timeTo={timeTo} onChange={choose} />
                    ) : null}
                </div>
            </FilterPopover>
        </div>
    );
};

function useDateRangeTrigger(
    anchor: RefObject<HTMLButtonElement | null>,
    label: string,
    tooltip: string,
    active: boolean,
    onActivate: () => void,
) {
    const mobile = useMobileToolbarScope();
    return useNativeGlassControl(anchor, {
        filterRail: true,
        label,
        tooltip,
        symbol: mobile ? '' : 'calendar',
        compact: false,
        disclosure: true,
        selected: active,
        onActivate,
    });
}
