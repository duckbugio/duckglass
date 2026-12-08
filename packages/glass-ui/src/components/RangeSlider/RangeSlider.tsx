import {type FC, type ReactNode} from 'react';
import {Slider, Text} from '../../core';
import './RangeSlider.scss';

type RangeSliderProps = {
    label: ReactNode;
    value: number;
    min: number;
    max: number;
    step?: number;
    disabled?: boolean;
    onUpdate: (value: number) => void;
    valueLabel?: ReactNode;
    description?: ReactNode;
};

export const RangeSlider: FC<RangeSliderProps> = ({
    label,
    value,
    min,
    max,
    step,
    disabled,
    onUpdate,
    valueLabel,
    description,
}) => {
    return (
        <div className="dg-range-slider">
            <div className="dg-range-slider__header">
                <Text as="label" variant="subheader-2">
                    {label}
                </Text>
                {valueLabel === undefined ? null : (
                    <Text variant="body-2" color="secondary" className="dg-range-slider__value">
                        {valueLabel}
                    </Text>
                )}
            </div>
            <Slider
                className="dg-range-slider__input"
                min={min}
                max={max}
                step={step}
                value={value}
                disabled={disabled}
                onUpdate={(next) => onUpdate(next)}
            />
            {description ? (
                <Text variant="body-2" color="secondary">
                    {description}
                </Text>
            ) : null}
        </div>
    );
};
