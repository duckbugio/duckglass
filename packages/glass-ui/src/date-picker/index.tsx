import {type CSSProperties} from 'react';
import {type ZonedDateTime, dateTime} from '@duckbug/glass-intl/date';

type DateValue = {toDate: () => Date};

export type DatePickerProps = {
    value?: DateValue | null;
    onUpdate?: (value: ZonedDateTime | null) => void;
    placeholder?: string;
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

export const DatePicker = ({
    value,
    onUpdate,
    placeholder,
    size = 'm',
    disabled,
    style,
    className,
}: DatePickerProps) => (
    <label className={`dg-date-picker ${className ?? ''}`} data-size={size} style={style}>
        <input
            type="date"
            value={toInputValue(value)}
            aria-label={placeholder}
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
