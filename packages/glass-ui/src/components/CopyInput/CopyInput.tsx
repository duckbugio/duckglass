import {getButtonSize} from '../../core/Button';
import type React from 'react';
import {useRef, useState} from 'react';
import {Button, TextInput, Tooltip} from '../../core';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {Copy} from '../../lib/icons';
import {t} from '../../intl';
import styles from './CopyInput.module.scss';

interface CopyInputProps {
    label?: string;
    value: string | null;
    size?: 's' | 'm' | 'l' | 'xl';
    /** What the copy button copies ("Copy key"); "Copy" by default. */
    copyLabel?: string;
}

export const CopyInput: React.FC<CopyInputProps> = ({
    label,
    value,
    size = 'l',
    copyLabel = t('common.copy'),
}) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [isCopied, setIsCopied] = useState(false);

    const handleCopyClick = () => {
        if (inputRef.current) {
            navigator.clipboard.writeText(inputRef.current.value);
            setIsCopied(true);
            setTimeout(() => setIsCopied(false), 2000);
        }
    };

    return (
        <TextInput
            className={styles.root}
            label={label}

            controlRef={inputRef}
            value={value ?? ''}
            readOnly
            endContent={
                <Tooltip content={copyLabel} openDelay={TOOLTIP_OPEN_DELAY}>
                    <Button
                        tone="ghost"
                        size={getButtonSize(size)}
                        onClick={handleCopyClick}
                        aria-label={copyLabel}
                    >
                        <span className="dg-ui-button__icon">
                            <Copy />
                        </span>
                        {isCopied ? t('common.copied') : null}
                    </Button>
                </Tooltip>
            }
        />
    );
};
