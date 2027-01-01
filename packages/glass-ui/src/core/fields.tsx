import {useFieldLabelId} from './fieldLabel';
import {
    type ChangeEvent,
    type InputHTMLAttributes,
    type ReactNode,
    type Ref,
    useId,
    useRef,
    useState,
} from 'react';
import {X} from '../lib/icons';
import {joinClassNames} from './primitives';
import {t} from '../intl';
type TextInputProps = Omit<
    InputHTMLAttributes<HTMLInputElement>,
    'size' | 'onChange' | 'value' | 'defaultValue'
> & {
    value?: string;
    defaultValue?: string;
    view?: string;
    label?: ReactNode;
    hasClear?: boolean;
    onUpdate?: (value: string) => void;
    onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
    controlRef?: Ref<HTMLInputElement>;
    startContent?: ReactNode;
    endContent?: ReactNode;
    controlProps?: InputHTMLAttributes<HTMLInputElement>;
    error?: ReactNode;
};

function clearInput(input: HTMLInputElement | null) {
    if (!input) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, '');
    input.dispatchEvent(new Event('input', {bubbles: true}));
    input.focus();
}

function useInputAccessibility(
    props: Pick<
        InputHTMLAttributes<HTMLInputElement>,
        'aria-label' | 'aria-labelledby' | 'aria-describedby' | 'aria-invalid'
    >,
    label: ReactNode,
    error: ReactNode,
) {
    const fieldId = useId();
    // Without a label of its own, the row the field stands in (a `SettingsRow`) names it.
    const rowLabel = useFieldLabelId();
    const fallbackName = label ? fieldId : rowLabel;
    const accessibility = {
        'aria-labelledby':
            props['aria-labelledby'] ??
            (props['aria-label'] === undefined ? fallbackName : undefined),
        'aria-describedby':
            [props['aria-describedby'], error ? `${fieldId}-error` : undefined]
                .filter(Boolean)
                .join(' ') || undefined,
        'aria-invalid': props['aria-invalid'] ?? (error ? true : undefined),
    };
    return {fieldId, accessibility};
}

export const TextInput = ({
    value,
    defaultValue,
    view,
    label,
    hasClear,
    onUpdate,
    onChange,
    controlRef,
    startContent,
    endContent,
    controlProps,
    className,
    style,
    disabled,
    error,
    ...props
}: TextInputProps) => {
    const field = useInputAccessibility({...controlProps, ...props}, label, error);
    const Field = label ? 'label' : 'div';
    const inputRef = useRef<HTMLInputElement | null>(null);
    const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue ?? '');
    const update = (event: ChangeEvent<HTMLInputElement>) => {
        setUncontrolledValue(event.currentTarget.value);
        onChange?.(event);
        onUpdate?.(event.currentTarget.value);
    };
    return (
        <Field
            className={joinClassNames('dg-field', 'dg-field--input', className)}
            style={style}
            data-view={view}
            data-error={error ? true : undefined}
            data-disabled={disabled ? true : undefined}
        >
            {label ? (
                <span className="dg-field__label" id={field.fieldId}>
                    {label}
                </span>
            ) : null}
            <span className="dg-field__control">
                {startContent ? <span className="dg-field__start">{startContent}</span> : null}
                <input
                    {...controlProps}
                    {...props}
                    {...field.accessibility}
                    ref={(input) => {
                        inputRef.current = input;
                        if (typeof controlRef === 'function') controlRef(input);
                        else if (controlRef) Object.assign(controlRef, {current: input});
                    }}
                    value={value}
                    defaultValue={defaultValue}
                    disabled={disabled}
                    onChange={update}
                />
                {hasClear &&
                !(props.readOnly ?? controlProps?.readOnly) &&
                (value ?? uncontrolledValue) ? (
                    <button
                        type="button"
                        className="dg-field__clear"
                        aria-label={t('common.clear')}
                        disabled={disabled}
                        // Keep focus in the field: a collapsing search would
                        // otherwise hide this button before the click lands.
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => clearInput(inputRef.current)}
                    >
                        <X size={14} aria-hidden="true" />
                    </button>
                ) : null}
                {endContent ? <span className="dg-field__end">{endContent}</span> : null}
            </span>
            {error ? (
                <span className="dg-field__error" id={`${field.fieldId}-error`} role="alert">
                    {error}
                </span>
            ) : null}
        </Field>
    );
};

export type TextInputPropsPublic = TextInputProps;

type TextAreaProps = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> & {
    size?: string;
    label?: ReactNode;
    minRows?: number;
    maxRows?: number;
    /** The field is as tall as its text and has no handle to drag. */
    autoGrow?: boolean;
    /**
     * `title`: a name edited where it stands, without a field around it. `message`: the field of
     * a chat, one line tall and rounded, which grows with its text.
     */
    view?: 'normal' | 'title' | 'message';
    onUpdate?: (value: string) => void;
    onChange?: (event: ChangeEvent<HTMLTextAreaElement>) => void;
    controlRef?: Ref<HTMLTextAreaElement>;
};

export const TextArea = ({
    size = 'm',
    label,
    minRows,
    maxRows,
    autoGrow,
    view = 'normal',
    onUpdate,
    onChange,
    controlRef,
    className,
    rows,
    ...props
}: TextAreaProps) => {
    const {fieldId, accessibility} = useInputAccessibility(props, label, undefined);
    const control = (
        <textarea
            {...props}
            {...accessibility}
            ref={controlRef}
            rows={rows ?? minRows}
            className={joinClassNames(
                'dg-textarea',
                view !== 'normal' && `dg-textarea--${view}`,
                (autoGrow ?? view !== 'normal') && 'dg-textarea--auto-grow',
                className,
            )}
            data-size={size}
            style={{
                minHeight: minRows ? `${minRows * 1.5}em` : undefined,
                maxHeight: maxRows ? `${maxRows * 1.5}em` : undefined,
                ...props.style,
            }}
            onChange={(event) => {
                onChange?.(event);
                onUpdate?.(event.currentTarget.value);
            }}
        />
    );
    if (!label) return control;
    return (
        <label className="dg-field dg-field--textarea" data-size={size}>
            <span className="dg-field__label" id={fieldId}>
                {label}
            </span>
            {control}
        </label>
    );
};

export type TextAreaPropsPublic = TextAreaProps;

export type TextInputPropsAlias = TextInputProps;
export type TextAreaPropsAlias = TextAreaProps;
