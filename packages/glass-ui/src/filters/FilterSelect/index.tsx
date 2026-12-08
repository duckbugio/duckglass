import {
    type ComponentProps,
    type ReactNode,
    type RefObject,
    useEffect,
    useId,
    useRef,
    useState,
} from 'react';
import {
    ArrowRotateLeft,
    ChevronDown,
    CircleCheck,
    Cube,
    FunnelXmark,
    Globe,
    Pulse,
    Rocket,
    Tag,
} from '../../lib/icons';
import {Icon, type IconData, Popup, type Select, TextInput, Tooltip} from '../../core';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {t} from '../../intl';
import {useNativeGlassControl} from '../../native/useNativeGlassControl';
import {
    FilterOptionsSkeleton,
    FilterSheet,
    useFilterControlSheet,
    useFilterSheet,
} from '../FilterSheet';
import {
    FilterOptionIcon,
    FilterOptionMark,
    FilterOptionSeparator,
    groupFilterOptions,
    optionsHaveMarks,
} from '../FilterSheet/filterOptions';
import {type SelectOption, renderFilterOptionContent} from '../../core/select';
import {useNativePickerSource} from '../../native/useNativePickerSource';
import {NativePickerSource} from '../../native/NativePickerSource';
import {useMobileToolbarScope} from '../../layout/toolbarContext';
import './FilterSelect.scss';

const icons = {
    status: CircleCheck,
    regression: ArrowRotateLeft,
    release: Rocket,
    environment: Globe,
    service: Cube,
    tags: Tag,
    level: Pulse,
};
const nativeSymbols = {
    status: 'checkmark.circle',
    regression: 'arrow.uturn.backward',
    release: 'paperplane',
    environment: 'globe',
    service: 'cube',
    tags: 'tag',
    level: 'waveform.path.ecg',
    custom: 'line.3.horizontal.decrease',
};
type Props = ComponentProps<typeof Select> &
    ({filterName: keyof typeof icons; icon?: IconData} | {filterName: 'custom'; icon: IconData}) & {
        triggerLabel?: string;
        footer?: ReactNode;
        emptyContent?: ReactNode;
        onClear?: () => void;
    };

const facetIcon = ({icon, filterName}: Props) => icon ?? icons[filterName as keyof typeof icons];

const clearAction = (props: Props) => {
    const {value, hasClear, className, onClear, onUpdate} = props;
    const active = className?.split(' ').includes('dg-filter-field--active');
    if (!hasClear || !active || !(onClear ?? value?.length)) return undefined;
    return onClear ?? (() => onUpdate?.([]));
};

/** A sheet clears from its header instead. */
const FilterReset = ({
    props,
    close,
    hidden,
}: {
    props: Props;
    close: () => void;
    hidden: boolean;
}) => {
    const clear = clearAction(props);
    if (!clear || hidden) return null;
    return (
        <Tooltip content={t('common.clear')} openDelay={TOOLTIP_OPEN_DELAY}>
            <button
                type="button"
                className="dg-filter-select__clear"
                aria-label={t('common.clear')}
                onClick={() => {
                    clear();
                    close();
                }}
            >
                <FunnelXmark size={16} />
            </button>
        </Tooltip>
    );
};

const SelectOptionRow = ({
    option,
    reset,
    name,
    multiple,
    checked,
    marked,
    onChoose,
    onClose,
}: {
    option: SelectOption;
    reset: boolean;
    name: string;
    multiple: boolean;
    checked: boolean;
    marked?: boolean;
    onChoose: () => void;
    onClose: () => void;
}) => (
    <label className="dg-filter-select__option" data-checked={checked}>
        <input
            type={multiple ? 'checkbox' : 'radio'}
            name={name}
            checked={checked}
            disabled={option.disabled}
            onChange={onChoose}
            onClick={!multiple && checked ? onClose : undefined}
        />
        {option.participant ? null : (
            <FilterOptionIcon option={option} reset={reset} marked={marked} />
        )}
        <span className="dg-filter-select__option-content">
            {renderFilterOptionContent(option)}
        </span>
        <FilterOptionMark />
    </label>
);

const FilterOptions = ({
    props,
    id,
    close,
    insideSheet = false,
}: {
    props: Props;
    id: string;
    close: () => void;
    insideSheet?: boolean;
}) => {
    const {value = [], options = [], onUpdate, placeholder, filterable, multiple} = props;
    const [query, setQuery] = useState('');
    const flatOptions = options.flatMap((option) =>
        'options' in option ? option.options : [option],
    );
    const visibleOptions = flatOptions.filter((option) =>
        String(option.searchText ?? option.content ?? option.value)
            .toLocaleLowerCase()
            .includes(query.toLocaleLowerCase()),
    );
    const choose = (next: string) => {
        const toggled = value.includes(next)
            ? value.filter((item) => item !== next)
            : [...value, next];
        onUpdate?.(multiple ? toggled : [next]);
        if (!multiple) close();
    };
    const {resets, choices} = groupFilterOptions(visibleOptions, !multiple);
    const marked = optionsHaveMarks(flatOptions);
    const renderOption = (option: SelectOption, reset = false) => (
        <SelectOptionRow
            key={option.value}
            option={option}
            reset={reset}
            name={id}
            multiple={Boolean(multiple)}
            checked={value.includes(option.value)}
            marked={marked}
            onChoose={() => choose(option.value)}
            onClose={close}
        />
    );
    return (
        <div
            id={id}
            role={insideSheet ? undefined : 'dialog'}
            aria-label={insideSheet ? undefined : placeholder}
        >
            <div className="dg-filter-select__toolbar">
                {filterable && flatOptions.length > 0 ? (
                    <TextInput
                        value={query}
                        onUpdate={setQuery}
                        placeholder={t('observability.filters.search')}
                        hasClear
                    />
                ) : null}
                <FilterReset props={props} close={close} hidden={insideSheet} />
            </div>
            <div className="dg-filter-select__options">
                {props.loading ? <FilterOptionsSkeleton /> : null}
                {visibleOptions.length === 0 && !props.loading ? (
                    <p className="dg-filter-select__empty">
                        {(query ? undefined : props.emptyContent) ?? t('filters.noOptions')}
                    </p>
                ) : null}
                {resets.map((option) => renderOption(option, true))}
                {resets.length > 0 && choices.length > 0 ? <FilterOptionSeparator /> : null}
                {choices.map((option) => renderOption(option))}
            </div>
            {props.footer}
        </div>
    );
};

const flattenOptions = (options: Props['options'] = []) =>
    options.flatMap((option) => ('options' in option ? option.options : [option]));

const triggerLabel = (props: Props, flatOptions: ReturnType<typeof flattenOptions>) => {
    const selected = flatOptions.filter((option) => (props.value ?? []).includes(option.value));
    if (props.triggerLabel) return props.triggerLabel;
    return selected.length
        ? selected.map((option) => option.content ?? option.value).join(', ')
        : props.placeholder;
};

/** Toolbar rails name the filter; only form fields show its value. */
function useTriggerState(props: Props) {
    const mobile = useMobileToolbarScope();
    const rail = [useFilterControlSheet(), mobile].some(Boolean);
    const active = Boolean(props.className?.split(' ').includes('dg-filter-field--active'));
    return {
        label: rail
            ? (props.triggerLabel ?? props.placeholder)
            : triggerLabel(props, flattenOptions(props.options)),
        active,
        mobile,
        badge: rail && active && props.multiple ? props.value?.length : undefined,
    };
}

/** Options as a sheet on mobile and a popup on desktop at the trigger. */
const FilterOptionsLayer = ({
    asSheet,
    open,
    anchorRef,
    title,
    close,
    onClear,
    children,
}: {
    asSheet: boolean;
    open: boolean;
    anchorRef: RefObject<HTMLButtonElement | null>;
    title: string;
    close: () => void;
    onClear?: () => void;
    children: ReactNode;
}) =>
    asSheet ? (
        <FilterSheet open={open} title={title} onClear={onClear} onClose={close}>
            {children}
        </FilterSheet>
    ) : (
        <Popup
            open={open}
            anchorRef={anchorRef}
            onClose={close}
            className="dg-filter-select__popup"
        >
            {children}
        </Popup>
    );

const fieldWidth = ({width}: Props) =>
    width === 'max' ? 'var(--dg-record-filter-field-width, 100%)' : width;

export const FilterSelect = (props: Props) => {
    const {placeholder, disabled, className, filterName} = props;
    const anchorRef = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const id = useId();
    const {label, active, badge, mobile} = useTriggerState(props);
    const filterIcon = facetIcon(props);
    const close = () => setOpen(false);
    const asSheet = useFilterSheet();
    const pickerSource = useNativePickerSource(
        placeholder ?? '',
        Boolean(props.multiple),
        undefined,
        !asSheet,
    );
    const native = useNativeGlassControl(anchorRef, {
        filterRail: true,
        label: label ?? '',
        tooltip: placeholder,
        symbol: mobile ? '' : nativeSymbols[filterName],
        compact: false,
        disclosure: true,
        selected: active,
        badge,
        disabled: disabled,
        onActivate: () => setOpen((current) => !current),
        picker: pickerSource.picker,
        onPickerChange: pickerSource.onPickerChange,
        onPickerQuery: pickerSource.onPickerQuery,
        onPickerOpenChange: pickerSource.onPickerOpenChange,
    });
    const nativeActive = Boolean(native['data-native-glass-active']) && !asSheet;
    useEffect(() => {
        if (nativeActive) setOpen(false);
    }, [nativeActive]);
    return (
        <div
            className={['dg-filter-select', className].filter(Boolean).join(' ')}
            style={{width: fieldWidth(props)}}
        >
            <Tooltip content={label} anchorSelector="button" openDelay={TOOLTIP_OPEN_DELAY}>
                <button
                    ref={anchorRef}
                    {...native}
                    type="button"
                    className="dg-filter-select__trigger"
                    data-layout-debug-control="filter"
                    disabled={disabled}
                    aria-label={placeholder}
                    aria-expanded={open}
                    aria-controls={open ? id : undefined}
                    aria-haspopup="dialog"
                    onClick={() => (open ? close() : setOpen(true))}
                >
                    <Icon data={filterIcon} size={16} />
                    <span>{label}</span>
                    {badge ? <b>{badge}</b> : null}
                    <ChevronDown size={14} />
                </button>
            </Tooltip>
            <NativePickerSource source={pickerSource}>
                <FilterOptions props={props} id={`${id}-native`} close={close} />
            </NativePickerSource>
            <FilterOptionsLayer
                asSheet={asSheet}
                open={open && !nativeActive}
                anchorRef={anchorRef}
                title={placeholder ?? ''}
                close={close}
                onClear={clearAction(props)}
            >
                <FilterOptions props={props} id={id} close={close} insideSheet={asSheet} />
            </FilterOptionsLayer>
        </div>
    );
};
