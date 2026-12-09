import {
    type CSSProperties,
    type MouseEvent,
    type ReactNode,
    useEffect,
    useId,
    useRef,
    useState,
} from 'react';
import {getCapabilities, pickDate} from '@duckbugio/glass-native';
import {getLocale} from '@duckbugio/glass-intl';
import {type ZonedDateTime, dateTime, formatDate} from '@duckbugio/glass-intl/date';
import {useFieldLabelId} from '../core/fieldLabel';
import {t, useIntlRevision} from '../intl';
import {isTauriShell} from '../platform/isTauriShell';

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
    /** Whether the system picker offers to empty a filled field (default: it does). */
    hasClear?: boolean;
    disabled?: boolean;
    style?: CSSProperties;
    className?: string;
};

/** The field's moment; null without a valid one. */
const dayOf = (value?: DateValue | null): Date | null => {
    const date = value?.toDate();
    return date && !Number.isNaN(date.getTime()) ? date : null;
};

/** "1 Dec 2026", "1 дек. 2026 г.": the day in the app's language, never the device's. */
const dayText = (date: Date, locale: string) =>
    formatDate(date, locale, {day: 'numeric', month: 'short', year: 'numeric'});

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

// Known once the bridge answers, so a later field starts with it.
let nativeKnown = false;

/** Whether the shell shows the system date picker in a given locale (`pickDate`). */
function useNativeDatePicker() {
    const [supported, setSupported] = useState(nativeKnown);
    useEffect(() => {
        if (!isTauriShell()) return undefined;
        let mounted = true;
        getCapabilities()
            .then(({datePicker}) => {
                nativeKnown = datePicker === true;
                if (mounted) setSupported(nativeKnown);
            })
            .catch(() => undefined);
        return () => {
            mounted = false;
        };
    }, []);
    return supported;
}

/** The field's name as text, for VoiceOver on the native picker. */
function nameText(field: HTMLElement, name: ReturnType<typeof useAccessibleName>) {
    if (name['aria-label']) return name['aria-label'];
    const text = (name['aria-labelledby']?.split(/\s+/) ?? [])
        .map((id) => field.ownerDocument.getElementById(id)?.textContent?.trim())
        .filter(Boolean)
        .join(' ');
    return text || undefined;
}

type FieldProps = {
    props: DatePickerProps;
    name: ReturnType<typeof useAccessibleName>;
    locale: string;
    /** The field's day, `YYYY-MM-DD`; empty without one. */
    day: string;
    /** The day as the app writes it, or the placeholder. */
    text: ReactNode;
};

/** The native shells' field: a button that opens the system calendar in the app's locale. */
function NativeDateField({props, name, locale, day, text}: FieldProps) {
    const {onUpdate, hasClear = true, disabled} = props;
    const textId = useId();
    const picking = useRef(false);
    const open = async (event: MouseEvent<HTMLButtonElement>) => {
        if (picking.current) return;
        picking.current = true;
        const button = event.currentTarget;
        try {
            const result = await pickDate(
                {
                    value: day || null,
                    locale,
                    label: nameText(button, name),
                    clearTitle: day && hasClear ? t('common.clear') : undefined,
                    anchor: button.getBoundingClientRect(),
                },
                button.ownerDocument,
            );
            if (result.type === 'picked') onUpdate?.(dateTime(result.value));
            else if (result.type === 'cleared') onUpdate?.(null);
        } catch {
            // The picker could not be shown: the field keeps its day.
        } finally {
            picking.current = false;
        }
    };
    return (
        <button
            type="button"
            className="dg-date-picker__field"
            {...name}
            aria-describedby={textId}
            aria-haspopup="dialog"
            disabled={disabled}
            onClick={open}
        >
            <span id={textId} className="dg-date-picker__text" data-empty={day ? undefined : true}>
                {text}
            </span>
        </button>
    );
}

/** A browser's field: its own date input, invisible over the text, opens its picker on a click. */
function WebDateField({props, name, locale, day, text}: FieldProps) {
    const {onUpdate, disabled} = props;
    return (
        <>
            <span className="dg-date-picker__field" aria-hidden="true">
                <span className="dg-date-picker__text" data-empty={day ? undefined : true}>
                    {text}
                </span>
            </span>
            <input
                type="date"
                className="dg-date-picker__input"
                lang={locale}
                value={day}
                {...name}
                disabled={disabled}
                onClick={(event) => {
                    try {
                        event.currentTarget.showPicker();
                    } catch {
                        // Not in this browser, or not from this gesture: the input still edits.
                    }
                }}
                onChange={(event) => {
                    const next = event.currentTarget.value;
                    onUpdate?.(next ? dateTime(next) : null);
                }}
            />
        </>
    );
}

/**
 * A day. The field shows it in the app's language (glass-intl), never the device's: in the
 * native shells it opens the system calendar in the same locale (`pickDate`); in a browser the
 * browser's own date input lies over the text and any click opens its picker.
 */
export const DatePicker = (props: DatePickerProps) => {
    const {value, placeholder, size = 'm', style} = props;
    useIntlRevision();
    const locale = getLocale();
    const name = useAccessibleName(props);
    const native = useNativeDatePicker();
    const date = dayOf(value);
    const day = date ? dateTime(date).format('YYYY-MM-DD') : '';
    const text = date ? dayText(date, locale) : (placeholder ?? '');
    const field = {props, name, locale, day, text};
    const className = ['dg-date-picker', props.className].filter(Boolean).join(' ');
    return native ? (
        <span className={className} data-size={size} style={style}>
            <NativeDateField {...field} />
        </span>
    ) : (
        <label className={className} data-size={size} style={style}>
            <WebDateField {...field} />
        </label>
    );
};
