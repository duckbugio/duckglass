import {type CSSProperties} from 'react';
import {type ZonedDateTime, dateTime} from '@duckbugio/glass-intl/date';
import {useFieldLabelId} from '../core/fieldLabel';

type DateValue = {toDate: () => Date};

export type DatePickerProps = {
    value?: DateValue | null;
    onUpdate?: (value: ZonedDateTime | null) => void;
    placeholder?: string;
    /** The field's name for assistive technology; without it, `aria-labelledby` or the row's label. */
    'aria-label'?: string;
    /** The id of the element that names the field. */
    'aria-labelledby'?: string;
    size?: string;
    format?: string;
    hasClear?: boolean;
    disabled?: boolean;
    style?: CSSProperties;
    className?: string;
};

const toInputValue = (value?: DateValue | null): string => {
    if (!value) return '';
    const date = value.toDate();
    if (Number.isNaN(date.getTime())) return '';
    return dateTime(date).format('YYYY-MM-DD');
};

/**
 * The name, in order: the app's `aria-label`, its `aria-labelledby`, the label of the row the
 * picker stands in (`SettingsRow`), the placeholder.
 */
function useAccessibleName(props: DatePickerProps) {
    const rowLabel = useFieldLabelId();
    const labelledBy = props['aria-labelledby'] ?? (props['aria-label'] ? undefined : rowLabel);
    return {
        'aria-label': props['aria-label'] ?? (labelledBy ? undefined : props.placeholder),
        'aria-labelledby': labelledBy,
    };
}

export const DatePicker = (props: DatePickerProps) => {
    const {value, onUpdate, size = 'm', disabled, style, className} = props;
    const name = useAccessibleName(props);
    return (
        <label className={`dg-date-picker ${className ?? ''}`} data-size={size} style={style}>
            <input
                type="date"
                value={toInputValue(value)}
                {...name}
                disabled={disabled}
                onChange={(event) => {
                    if (!event.currentTarget.value) {
                        onUpdate?.(null);
                        return;
                    }
                    onUpdate?.(dateTime(event.currentTarget.value));
                }}
            />
        </label>
    );
};
