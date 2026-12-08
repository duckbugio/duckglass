import {getButtonSize} from '../../core/Button';
import {type FC} from 'react';
import {Button, Icon, TextArea, Tooltip} from '../../core';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {Xmark} from '../../lib/icons';
import type {TextAreaProps} from '../../core';
import {t} from '../../intl';

type TextAreaWithClearProps = Omit<TextAreaProps, 'rightContent'> & {
    onClear: () => void;
    showClear?: boolean;
    clearDisabled?: boolean;
    /** If true, field is optional and clear button is shown (on hover only). If false, no clear. */
    optional?: boolean;
};

const WRAPPER_CLASS = 'dg-text-area-with-clear-optional';
const CLEAR_BTN_CLASS = 'dg-input-clear-button';

export const TextAreaWithClear: FC<TextAreaWithClearProps> = ({
    onClear,
    showClear = true,
    clearDisabled = false,
    optional = false,
    value,
    size = 'l',
    ...props
}) => {
    const hasValue = Boolean(value && String(value).trim() !== '');
    const showClearButton = optional && showClear && hasValue;

    return (
        <div style={{position: 'relative'}} className={showClearButton ? WRAPPER_CLASS : undefined}>
            <TextArea {...props} value={value} size={size} />
            {showClearButton && (
                // The wrapper carries the corner placement so the tooltip anchors to the button.
                <span style={{position: 'absolute', top: '8px', right: '8px', zIndex: 1}}>
                    <Tooltip content={t('common.clear')} openDelay={TOOLTIP_OPEN_DELAY}>
                        <Button
                            tone="ghost"
                            size={getButtonSize(size)}
                            onClick={onClear}
                            disabled={clearDisabled}
                            aria-label={t('common.clear')}
                            className={CLEAR_BTN_CLASS}
                            style={{
                                padding: '4px',
                                minWidth: 'auto',
                                height: 'auto',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Icon data={Xmark} size={16} />
                        </Button>
                    </Tooltip>
                </span>
            )}
        </div>
    );
};
