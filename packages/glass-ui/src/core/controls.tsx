import {useFieldLabelId} from './fieldLabel';
import {
    type ChangeEvent,
    Children,
    type InputHTMLAttributes,
    type ReactNode,
    cloneElement,
    isValidElement,
} from 'react';
import {ChevronLeft, ChevronRight} from '../lib/icons';
import {joinClassNames} from './primitives';

const anyTrue = (...values: unknown[]) => values.some(Boolean);

import {Button} from './Button';
export {Button, IconButton} from './Button';

export {TextInput, TextArea} from './fields';
export type {
    TextAreaPropsPublic,
    TextInputPropsPublic,
    TextInputPropsAlias,
    TextAreaPropsAlias,
} from './fields';

/** A toggle without its own name or text takes the label of the row it stands in. */
const useToggleLabel = (
    props: Pick<InputHTMLAttributes<HTMLInputElement>, 'aria-label' | 'aria-labelledby'>,
    text: ReactNode,
) => {
    const rowLabel = useFieldLabelId();
    if (props['aria-labelledby'] !== undefined) return props['aria-labelledby'];
    return props['aria-label'] !== undefined || text ? undefined : rowLabel;
};

type ToggleProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'onChange' | 'content'> & {
    size?: string;
    content?: ReactNode;
    onUpdate?: (checked: boolean) => void;
    onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
    indeterminate?: boolean;
};

export const Checkbox = ({
    size,
    content,
    children,
    onUpdate,
    onChange,
    indeterminate,
    className,
    ...props
}: ToggleProps) => {
    const labelledBy = useToggleLabel(props, content ?? children);
    return (
        <label
            className={joinClassNames('dg-check', className)}
            data-size={size}
            data-disabled={props.disabled ? true : undefined}
        >
            <input
                {...props}
                aria-labelledby={labelledBy}
                type="checkbox"
                ref={(input) => {
                    if (input) Object.assign(input, {indeterminate: Boolean(indeterminate)});
                }}
                onChange={(event) => {
                    onChange?.(event);
                    onUpdate?.(event.currentTarget.checked);
                }}
            />
            <span className="dg-check__mark" aria-hidden="true" />
            {(content ?? children) ? <span>{content ?? children}</span> : null}
        </label>
    );
};

export const Switch = ({
    icon,
    content,
    children,
    className,
    size,
    onChange,
    onUpdate,
    ...props
}: ToggleProps & {icon?: ReactNode}) => {
    const labelledBy = useToggleLabel(props, content ?? children);
    return (
        <label
            className={joinClassNames('dg-switch', className)}
            data-size={size}
            data-disabled={props.disabled ? true : undefined}
        >
            <input
                {...props}
                aria-labelledby={labelledBy}
                type="checkbox"
                role="switch"
                onChange={(event) => {
                    onChange?.(event);
                    onUpdate?.(event.currentTarget.checked);
                }}
            />
            <span className="dg-switch__track" aria-hidden="true">
                <span />
            </span>
            {icon ? (
                <span className="dg-switch__icon" aria-hidden="true">
                    {icon}
                </span>
            ) : null}
            {(content ?? children) ? <span>{content ?? children}</span> : null}
        </label>
    );
};

/** Grouped settings rows: optional icon, label, control on the trailing edge, hint below. */
export const SwitchGroup = ({
    children,
    title,
    hint,
}: {
    children: ReactNode;
    title?: ReactNode;
    hint?: ReactNode;
}) => (
    <div className="dg-switch-group">
        {title ? <div className="dg-settings-group__header">{title}</div> : null}
        <div className="dg-switch-group__rows">{children}</div>
        {hint ? <p className="dg-switch-group__hint">{hint}</p> : null}
    </div>
);

type RadioProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'content'> & {
    content?: ReactNode;
};

export const Radio = ({content, children, className, ...props}: RadioProps) => (
    <label
        className={joinClassNames('dg-radio', className)}
        data-disabled={props.disabled ? true : undefined}
    >
        <input {...props} type="radio" />
        <span className="dg-radio__mark" aria-hidden="true" />
        <span>{content ?? children}</span>
    </label>
);

type RadioGroupProps = {
    value?: string;
    direction?: 'horizontal' | 'vertical';
    onUpdate?: (value: string) => void;
    disabled?: boolean;
    children?: ReactNode;
};

export const RadioGroup = ({
    value,
    direction = 'vertical',
    onUpdate,
    disabled,
    children,
}: RadioGroupProps) => (
    <div className="dg-radio-group" data-direction={direction} role="radiogroup">
        {Children.map(children, (child) =>
            isValidElement<RadioProps>(child)
                ? cloneElement(child, {
                      checked: child.props.value === value,
                      disabled: anyTrue(disabled, child.props.disabled),
                      onChange: (event: ChangeEvent<HTMLInputElement>) =>
                          onUpdate?.(event.currentTarget.value),
                  })
                : child,
        )}
    </div>
);

type SegmentedOption<T extends string> = {value: T; content: ReactNode; disabled?: boolean};

export const SegmentedRadioGroup = <T extends string>({
    value,
    onUpdate,
    options,
    size,
    width,
    disabled,
}: {
    value: T;
    onUpdate: (value: T) => void;
    options: Array<SegmentedOption<T>>;
    size?: string;
    width?: string;
    disabled?: boolean;
}) => (
    <div className="dg-segmented" data-size={size} data-width={width} role="radiogroup">
        {options.map((option) => (
            <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={option.value === value}
                className="dg-segmented__item"
                disabled={anyTrue(disabled, option.disabled)}
                onClick={() => onUpdate(option.value)}
            >
                {option.content}
            </button>
        ))}
    </div>
);

export const Slider = ({
    value,
    onUpdate,
    className,
    ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
    value: number;
    onUpdate: (value: number) => void;
}) => (
    <input
        {...props}
        className={joinClassNames('dg-slider', className)}
        type="range"
        value={value}
        onChange={(event) => onUpdate(Number(event.currentTarget.value))}
    />
);

export const Pagination = ({
    page,
    pageSize,
    total,
    onUpdate,
}: {
    page: number;
    pageSize: number;
    total: number;
    onUpdate: (page: number) => void;
    compact?: boolean;
    showInput?: boolean;
}) => {
    const pages = Math.max(1, Math.ceil(total / pageSize));
    return (
        <nav className="dg-pagination" aria-label="Pagination">
            <Button
                tone="ghost"
                size="sm"
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() => onUpdate(page - 1)}
            >
                <ChevronLeft size={16} aria-hidden="true" />
            </Button>
            <span>
                {page} / {pages}
            </span>
            <Button
                tone="ghost"
                size="sm"
                aria-label="Next page"
                disabled={page >= pages}
                onClick={() => onUpdate(page + 1)}
            >
                <ChevronRight size={16} aria-hidden="true" />
            </Button>
        </nav>
    );
};
