import {type ReactNode, type RefObject, useId, useRef, useState} from 'react';
import {t} from '../intl';
import {FilterSheet, useFilterSheet} from '../filters/FilterSheet/FilterSheet';
import {
    FilterOptionIcon,
    FilterOptionMark,
    FilterOptionSeparator,
    groupFilterOptions,
    optionsHaveMarks,
} from '../filters/FilterSheet/filterOptions';
import {FilterOptionRow} from '../filters/FilterOptionRow/FilterOptionRow';
import '../filters/FilterMenu/FilterMenu.scss';
import {Popup} from './popup';
import {Loader} from './primitives';
import {type SelectOption, getOptionText, renderFilterOptionContent} from './selectOptions';
import type {SelectProps} from './selectTypes';

function SelectSheetOptions<T extends string>({
    options,
    value,
    multiple,
    onSelect,
    clearAction,
}: {
    options: SelectOption<T>[];
    value: T[];
    multiple?: boolean;
    onSelect: (value: T) => void;
    clearAction?: ReactNode;
}) {
    const id = useId();
    if (!options.length && !clearAction) return <p>{t('filters.noOptions')}</p>;
    const {resets, choices} = groupFilterOptions(options);
    const renderOption = (option: SelectOption<T>) => {
        const checked = value.includes(option.value);
        return (
            <label key={option.value} className="dg-select__sheet-option">
                <input
                    type={multiple ? 'checkbox' : 'radio'}
                    name={id}
                    checked={checked}
                    disabled={option.disabled}
                    onChange={() => onSelect(option.value)}
                />
                <FilterOptionIcon option={option} />
                <span>{renderFilterOptionContent(option)}</span>
                <FilterOptionMark />
            </label>
        );
    };
    return (
        <>
            <div className="dg-select__sheet-options">
                {clearAction}
                {resets.map(renderOption)}
                {(clearAction || resets.length > 0) && choices.length > 0 ? (
                    <FilterOptionSeparator />
                ) : null}
                {choices.map(renderOption)}
            </div>
            {options.length === 0 ? <p>{t('filters.noOptions')}</p> : null}
        </>
    );
}

function SelectPopupOptions<T extends string>({
    options,
    value,
    multiple,
    onSelect,
}: {
    options: SelectOption<T>[];
    value: T[];
    multiple?: boolean;
    onSelect: (value: T) => void;
}) {
    const name = useId();
    const {resets, choices} = groupFilterOptions(options, !multiple);
    const marked = optionsHaveMarks(choices);
    const renderOption = (option: SelectOption<T>, reset = false, separated = false) => (
        <FilterOptionRow
            key={option.value}
            option={{
                ...option,
                reset,
                separatorBefore: separated,
                content: renderFilterOptionContent(option),
            }}
            checked={value.includes(option.value)}
            selectionMode={multiple ? 'multiple' : 'single'}
            name={multiple ? undefined : name}
            marked={marked}
            onChange={() => onSelect(option.value)}
        />
    );
    if (!options.length)
        return <div className="dg-filter-menu__empty">{t('filters.noOptions')}</div>;
    return (
        <>
            {resets.map((option) => renderOption(option, true))}
            {choices.map((option, index) =>
                renderOption(option, false, index === 0 && resets.length > 0 && !option.groupLabel),
            )}
        </>
    );
}

function SelectChoiceLayer<T extends string>({
    asSheet,
    open,
    title,
    trigger,
    updateOpen,
    searchInput,
    clearAction,
    options,
    value,
    multiple,
    choose,
}: {
    asSheet: boolean;
    open: boolean;
    title: string;
    trigger: RefObject<HTMLButtonElement | null>;
    updateOpen: (open: boolean) => void;
    searchInput: ReactNode;
    clearAction: ReactNode;
    options: SelectOption<T>[];
    value: T[];
    multiple?: boolean;
    choose: (value: T) => void;
}) {
    return (
        <>
            <FilterSheet open={open && asSheet} title={title} onClose={() => updateOpen(false)}>
                {searchInput}
                <SelectSheetOptions
                    options={options}
                    value={value}
                    multiple={multiple}
                    onSelect={choose}
                    clearAction={clearAction}
                />
            </FilterSheet>
            <Popup
                open={open && !asSheet}
                anchorRef={trigger}
                onOpenChange={updateOpen}
                focusOnOpen
                restoreFocus
                className="dg-filter-menu-popup"
            >
                <div className="dg-filter-menu dg-filter-menu--floating">
                    {searchInput ? (
                        <div className="dg-filter-menu__search">{searchInput}</div>
                    ) : null}
                    <div className="dg-filter-menu__floating-menu">
                        <SelectPopupOptions
                            options={options}
                            value={value}
                            multiple={multiple}
                            onSelect={choose}
                        />
                        {clearAction}
                    </div>
                </div>
            </Popup>
        </>
    );
}

/** The filters' choices for a form: a sheet on phones, their popup on desktop. */
export function SelectChoiceControl<T extends string>({
    props,
    options,
    searchInput,
}: {
    props: SelectProps<T>;
    options: SelectOption<T>[];
    searchInput: ReactNode;
}) {
    const {value = [], multiple, onUpdate, onOpenChange} = props;
    const [open, setOpen] = useState(false);
    const asSheet = useFilterSheet();
    const trigger = useRef<HTMLButtonElement>(null);
    const title =
        props['aria-label'] ??
        (typeof props.label === 'string' ? props.label : props.placeholder) ??
        t('filters.all');
    const unavailable = [props.disabled, props.loading].some(Boolean);
    const updateOpen = (next: boolean) => {
        setOpen(next);
        onOpenChange?.(next);
    };
    const choose = (next: T) => {
        if (multiple) {
            onUpdate?.(
                value.includes(next)
                    ? value.filter((selected) => selected !== next)
                    : [...value, next],
            );
            return;
        }
        onUpdate?.([next]);
        updateOpen(false);
    };
    const selected = options
        .filter((option) => value.includes(option.value))
        .map((option) => getOptionText(option.content) || option.value)
        .join(', ');
    const clearAction =
        props.hasClear && value.length > 0 ? (
            <button
                type="button"
                className="dg-menu__item"
                onClick={() => {
                    onUpdate?.([]);
                    updateOpen(false);
                }}
            >
                {t('common.clear')}
            </button>
        ) : null;
    return (
        <>
            <span className="dg-select__control">
                <button
                    ref={trigger}
                    id={props.id}
                    type="button"
                    className="dg-select__native dg-select__sheet-trigger"
                    aria-label={title}
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    disabled={unavailable}
                    onClick={() => updateOpen(asSheet || !open)}
                >
                    {selected || (props.placeholder ?? title)}
                </button>
                {props.loading ? <Loader size="s" /> : null}
            </span>
            <SelectChoiceLayer
                {...{asSheet, open, title, trigger, updateOpen, searchInput, clearAction}}
                options={options}
                value={value}
                multiple={multiple}
                choose={choose}
            />
        </>
    );
}
