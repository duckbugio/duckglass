import {type CSSProperties, type ReactNode, useEffect, useId, useRef, useState} from 'react';
import '../DurationSlider/DurationSlider.scss';

type Option<T extends string> = {
    value: T;
    /** Accessible text; also shown unless `content` replaces it. */
    label: string;
    /** Visible replacement for `label`, such as an icon. */
    content?: ReactNode;
};

type Props<T extends string> = {
    options: Option<T>[];
    value: T;
    onUpdate: (value: T) => void;
    label: string;
    /** Keeps `label` as the accessible name when the surrounding section already shows it. */
    hideLabel?: boolean;
    /** Previews a pointer drag and calls `onUpdate` once on release (keyboard steps still commit). */
    commitOnRelease?: boolean;
    disabled?: boolean;
    className?: string;
};

export function DiscreteSlider<T extends string>({
    options,
    value,
    onUpdate,
    label,
    hideLabel,
    commitOnRelease,
    disabled,
    className,
}: Props<T>) {
    const id = useId();
    const [preview, setPreview] = useState<number | null>(null);
    const dragging = useRef(false);
    useEffect(() => {
        if (!disabled) setPreview(null);
    }, [value, disabled]);
    const index = options.findIndex((option) => option.value === value);
    if (options.length < 2 || index < 0) return null;
    const step = preview ?? index;
    const commit = (next: number) => {
        dragging.current = false;
        if (next !== index) onUpdate(options[next].value);
    };
    const progress = step / (options.length - 1);
    const style = {
        '--duration-progress': `calc(${progress * 100}% + ${14 - progress * 28}px)`,
    } as CSSProperties;
    const show = (option: Option<T>) => option.content ?? option.label;
    return (
        <div
            className={`caffeinate-duration ${className ?? ''}`}
            data-disabled={disabled ? true : undefined}
        >
            <div className="caffeinate-duration__heading">
                {hideLabel ? null : <label htmlFor={id}>{label}</label>}
                <output htmlFor={id}>{show(options[step])}</output>
            </div>
            <div className="caffeinate-duration__slider" style={style}>
                <div className="caffeinate-duration__track" aria-hidden="true">
                    {options.map((option, position) => (
                        <i key={option.value} data-filled={position <= step || undefined} />
                    ))}
                </div>
                <input
                    id={id}
                    type="range"
                    min={0}
                    max={options.length - 1}
                    step={1}
                    value={step}
                    disabled={disabled}
                    aria-label={hideLabel ? label : undefined}
                    aria-valuetext={options[step].label}
                    onPointerDown={() => {
                        dragging.current = Boolean(commitOnRelease);
                    }}
                    onChange={(event) => {
                        const next = Number(event.target.value);
                        // Hold the new step until the (possibly async) owner echoes it back.
                        if (commitOnRelease) setPreview(next);
                        if (!dragging.current) commit(next);
                    }}
                    onPointerUp={(event) => {
                        if (dragging.current) commit(Number(event.currentTarget.value));
                    }}
                    onPointerCancel={() => {
                        dragging.current = false;
                        setPreview(null);
                    }}
                    onBlur={() => {
                        if (dragging.current) commit(step);
                    }}
                />
            </div>
            <div className="caffeinate-duration__ends" aria-hidden="true">
                <span>{show(options[0])}</span>
                <span>{show(options[options.length - 1])}</span>
            </div>
        </div>
    );
}
