import {type Ref, useMemo, useRef, useState} from 'react';
import {X} from '../lib/icons';
import {groupFilterOptions} from '../filters/FilterSheet/filterOptions';
import {Loader, joinClassNames} from './primitives';
import {TextInput} from './controls';
import {
    type SelectOption,
    SelectOptionGroup,
    SelectOptionMarker,
    collectSelectOptions,
    getOptionText,
} from './selectOptions';
import type {SelectProps} from './selectTypes';
import {SelectChoiceControl} from './SelectChoiceControl';
import {t} from '../intl';
import {useFieldLabelId} from './fieldLabel';

export {type SelectOption, renderFilterOptionContent} from './selectOptions';

type NativeSelectProps<T extends string> = Pick<
    SelectProps<T>,
    'disabled' | 'loading' | 'multiple' | 'onOpenChange' | 'onUpdate' | 'placeholder'
> & {
    allOptions: Array<SelectOption<T>>;
    id?: string;
    ariaLabel?: string;
    ariaLabelledBy?: string;
    overlay: boolean;
    controlRef: Ref<HTMLSelectElement>;
    value: T[];
};

/** The select's own name; without one, the row it stands in names it, then its placeholder. */
const useSelectName = (
    props: Pick<SelectProps<string>, 'aria-label' | 'label' | 'placeholder'>,
) => {
    const rowLabel = useFieldLabelId();
    const own = props['aria-label'] ?? (typeof props.label === 'string' ? props.label : undefined);
    return {label: own ?? props.placeholder, labelledBy: own ? undefined : rowLabel};
};

const NativeSelect = <T extends string>({
    allOptions,
    id,
    ariaLabel,
    ariaLabelledBy,
    disabled,
    loading,
    multiple,
    onOpenChange,
    onUpdate,
    overlay,
    controlRef,
    placeholder,
    value,
}: NativeSelectProps<T>) => {
    const {resets, choices} = groupFilterOptions(allOptions);
    const renderOption = (option: SelectOption<T>) => (
        <option key={option.value} value={option.value} disabled={option.disabled}>
            {getOptionText(option.content) || option.value}
        </option>
    );
    return (
        <select
            ref={controlRef}
            id={id}
            className={joinClassNames('dg-select__native', overlay && 'dg-select__native--overlay')}
            value={multiple ? value : (value[0] ?? '')}
            multiple={multiple}
            disabled={[disabled, loading].some(Boolean)}
            aria-label={ariaLabelledBy ? undefined : ariaLabel}
            aria-labelledby={ariaLabelledBy}
            onFocus={() => onOpenChange?.(true)}
            onBlur={() => onOpenChange?.(false)}
            onChange={(event) => {
                const nextValues = Array.from(event.currentTarget.selectedOptions).map(
                    (selected) => selected.value as T,
                );
                onUpdate?.(nextValues);
            }}
        >
            {multiple || allOptions.some((option) => option.value === '') ? null : (
                <option value="" hidden>
                    {placeholder ?? ''}
                </option>
            )}
            {resets.length && choices.length ? (
                <>
                    <optgroup label="">{resets.map(renderOption)}</optgroup>
                    <optgroup label="">{choices.map(renderOption)}</optgroup>
                </>
            ) : (
                allOptions.map(renderOption)
            )}
        </select>
    );
};

function SelectSearch({
    value,
    onChange,
    label,
    disabled,
}: {
    value: string;
    onChange: (next: string) => void;
    label?: string;
    disabled?: boolean;
}) {
    return (
        <TextInput
            aria-label={label ?? t('search.placeholder')}
            placeholder={label ?? t('search.placeholder')}
            value={value}
            disabled={disabled}
            hasClear
            onUpdate={onChange}
        />
    );
}

function filterOptions<T extends string>(
    options: SelectOption<T>[],
    value: T[],
    search: string,
    filterOption?: SelectProps<T>['filterOption'],
) {
    return search
        ? options.filter(
              (option) =>
                  value.includes(option.value) ||
                  (filterOption
                      ? filterOption(option, search)
                      : (getOptionText(option.content) || option.value)
                            .toLocaleLowerCase()
                            .includes(search.toLocaleLowerCase())),
          )
        : options;
}

function SelectValueControl<T extends string>({
    props,
    options,
}: {
    props: SelectProps<T>;
    options: SelectOption<T>[];
}) {
    const triggerRef = useRef<HTMLButtonElement>(null);
    const selectRef = useRef<HTMLSelectElement>(null);
    const {value = [], disabled, loading, renderControl, onUpdate} = props;
    const unavailable = [disabled, loading].some(Boolean);
    const name = useSelectName(props);
    return (
        <span className={renderControl ? 'dg-select__custom-control' : 'dg-select__control'}>
            {renderControl?.({
                triggerProps: {type: 'button', disabled: unavailable},
                ref: triggerRef,
            })}
            <NativeSelect
                {...props}
                controlRef={selectRef}
                allOptions={options}
                ariaLabel={name.label}
                ariaLabelledBy={name.labelledBy}
                overlay={Boolean(renderControl)}
                value={value}
            />
            {props.hasClear && value.length > 0 ? (
                <button
                    type="button"
                    className="dg-field__clear dg-select__clear"
                    aria-label={t('common.clear')}
                    disabled={unavailable}
                    onClick={() => {
                        onUpdate?.([]);
                        selectRef.current?.focus();
                    }}
                >
                    <X size={14} aria-hidden="true" />
                </button>
            ) : null}
            {loading && !renderControl ? <Loader size="s" /> : null}
        </span>
    );
}

const SelectBase = <T extends string = string>(props: SelectProps<T>) => {
    const {value = [], options, children, width, filterable, filterOption} = props;
    const allOptions = useMemo(() => {
        const source = options ?? collectSelectOptions<T>(children);
        return source.flatMap((option) => ('options' in option ? option.options : [option]));
    }, [children, options]);
    const [localFilter, setLocalFilter] = useState('');
    const search = props.filter ?? localFilter;
    const visibleOptions = filterOptions(allOptions, value, filterable ? search : '', filterOption);
    const searchInput = filterable ? (
        <SelectSearch
            value={search}
            label={props.filterPlaceholder}
            disabled={[props.disabled, props.loading].some(Boolean)}
            onChange={(next) => {
                setLocalFilter(next);
                props.onFilterChange?.(next);
            }}
        />
    ) : null;
    return (
        <div
            className={joinClassNames(
                'dg-select',
                props.loading && 'dg-select--loading',
                props.className,
            )}
            style={width && width !== 'max' ? {width} : undefined}
            data-clearable={Boolean(props.hasClear && value.length) || undefined}
            data-size={props.size ?? 'm'}
            data-width={width}
            data-disabled={props.disabled ? true : undefined}
        >
            {props.label ? <span className="dg-field__label">{props.label}</span> : null}
            {props.filterSheet ? (
                <SelectChoiceControl
                    props={props}
                    options={visibleOptions}
                    searchInput={searchInput}
                />
            ) : (
                <>
                    {searchInput}
                    <SelectValueControl props={props} options={visibleOptions} />
                </>
            )}
        </div>
    );
};

export const Select = Object.assign(SelectBase, {
    Option: SelectOptionMarker,
    OptionGroup: SelectOptionGroup,
});
