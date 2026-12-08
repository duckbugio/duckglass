import type {ComponentPropsWithoutRef, ReactNode, Ref} from 'react';
import type {SelectOption} from './selectOptions';

type SelectControlRenderer = (props: {
    triggerProps: ComponentPropsWithoutRef<'button'>;
    ref: Ref<HTMLButtonElement>;
}) => ReactNode;

export type SelectProps<T extends string = string> = {
    id?: string;
    value?: T[];
    onUpdate?: (value: T[]) => void;
    options?: Array<SelectOption<T> | {label?: ReactNode; options: Array<SelectOption<T>>}>;
    children?: ReactNode;
    width?: string | number;
    size?: string;
    placeholder?: string;
    disabled?: boolean;
    loading?: boolean;
    hasClear?: boolean;
    multiple?: boolean;
    filterable?: boolean;
    filterSheet?: boolean;
    filter?: string;
    filterPlaceholder?: string;
    onFilterChange?: (filter: string) => void;
    onOpenChange?: (open: boolean) => void;
    renderControl?: SelectControlRenderer;
    renderOption?: (...args: never[]) => ReactNode;
    renderSelectedOption?: (...args: never[]) => ReactNode;
    filterOption?: (option: SelectOption<T>, filter: string) => boolean;
    className?: string;
    popupClassName?: string;
    label?: ReactNode;
    'aria-label'?: string;
};
