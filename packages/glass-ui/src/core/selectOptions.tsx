import {Children, Fragment, type ReactNode, isValidElement} from 'react';
import type {IconSource} from '../lib/icons';
import {type FilterPersonMetadata, FilterPersonOption} from '../filters/FilterPersonOption';

export type SelectOption<T extends string = string> = {
    icon?: IconSource;
    color?: string;
    value: T;
    content?: ReactNode;
    disabled?: boolean;
    reset?: boolean;
    /** Visible name of the group this option opens. */
    groupLabel?: string;
    /** Plain text of rich content, for search. */
    searchText?: string;
    participant?: FilterPersonMetadata;
    data?: {hasFlame?: boolean; [key: string]: unknown};
};

type SelectOptionMarkerProps<T extends string = string> = SelectOption<T> & {children?: ReactNode};
export const SelectOptionMarker = <T extends string>(_props: SelectOptionMarkerProps<T>) => null;

type SelectOptionGroupProps = {label?: ReactNode; children?: ReactNode};
export const SelectOptionGroup = (_props: SelectOptionGroupProps) => null;

export const collectSelectOptions = <T extends string>(
    children: ReactNode,
): Array<SelectOption<T>> => {
    const result: Array<SelectOption<T>> = [];
    Children.forEach(children, (child) => {
        if (!isValidElement(child)) return;
        if (child.type === 'option') {
            const props = child.props as {value: T; children?: ReactNode; disabled?: boolean};
            result.push({value: props.value, content: props.children, disabled: props.disabled});
            return;
        }
        if (child.type === Fragment) {
            result.push(
                ...collectSelectOptions<T>((child.props as {children?: ReactNode}).children),
            );
            return;
        }
        if (child.type === SelectOptionMarker) {
            const optionProps = child.props as SelectOptionMarkerProps<T>;
            result.push({...optionProps, content: optionProps.content ?? optionProps.children});
            return;
        }
        if (child.type === SelectOptionGroup) {
            const groupProps = child.props as SelectOptionGroupProps;
            result.push(...collectSelectOptions<T>(groupProps.children));
        }
    });
    return result;
};

export function getOptionText(node: ReactNode): string {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (isValidElement<{children?: ReactNode}>(node)) return getOptionText(node.props.children);
    return Children.toArray(node)
        .map((child) => (isValidElement(child) ? getOptionText(child) : String(child)))
        .join(' ');
}

export function renderFilterOptionContent(option: SelectOption) {
    const label = option.content ?? option.value;
    if (!option.participant) return label;
    const text = getOptionText(label) || option.value;
    const {name = text, ...participant} = option.participant;
    return <FilterPersonOption {...participant} name={name} label={text} />;
}

/** The option as a row of any choice list; a person is led by the avatar, not by an icon. */
export const selectOptionRow = <T extends string>(option: SelectOption<T>) => ({
    ...option,
    icon: option.participant ? undefined : option.icon,
    content: renderFilterOptionContent(option),
});
