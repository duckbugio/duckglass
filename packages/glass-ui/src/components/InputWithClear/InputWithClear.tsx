import {type FC} from 'react';
import {Button, TextInput, Tooltip} from '../../core';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {Xmark} from '../../lib/icons';
import type {TextInputProps} from '../../core';
import {t} from '../../intl';

type InputWithClearProps = Omit<TextInputProps, 'endContent'> & {
    onClear: () => void;
    showClear?: boolean;
    clearDisabled?: boolean;
    /** If true, field is optional and clear button is shown (on hover only). If false, no clear. */
    optional?: boolean;
};

const WRAPPER_CLASS = 'dg-input-with-clear-optional';
const CLEAR_BTN_CLASS = 'dg-input-clear-button';

export const InputWithClear: FC<InputWithClearProps> = ({
    onClear,
    showClear = true,
    clearDisabled = false,
    optional = false,
    value,
    ...props
}) => {
    const hasValue = Boolean(value && String(value).trim() !== '');
    const showClearButton = optional && showClear && hasValue;

    const input = (
        <TextInput
            {...props}
            value={value}

            endContent={
                showClearButton ? (
                    <Tooltip content={t('common.clear')} openDelay={TOOLTIP_OPEN_DELAY}>
                        <Button
                            tone="ghost"
                            size="sm"
                            onClick={onClear}
                            disabled={clearDisabled}
                            aria-label={t('common.clear')}
                            className={CLEAR_BTN_CLASS}
                        >
                            <span className="dg-ui-button__icon">
                                <Xmark />
                            </span>
                        </Button>
                    </Tooltip>
                ) : undefined
            }
        />
    );

    if (showClearButton) {
        return <div className={WRAPPER_CLASS}>{input}</div>;
    }
    return input;
};
