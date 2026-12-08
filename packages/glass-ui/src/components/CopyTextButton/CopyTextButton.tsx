import {getButtonSize} from '../../core/Button';
import {useCallback, useState} from 'react';
import {Button, Icon, Tooltip} from '../../core';
import {CircleCheck, Copy} from '../../lib/icons';
import {copyToClipboard} from '../../lib/clipboard';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {t as tt} from '../../intl';

type CopyTextButtonProps = {
    /** Built lazily so the caller can assemble the text from current state. */
    getText: () => string;
    label: string;
    className?: string;
    size?: 'xs' | 's' | 'm' | 'l' | 'xl';
    disabled?: boolean;
};

/**
 * Copies a block of text and confirms it in place for two seconds.
 * `copyToClipboard` carries the execCommand fallback the Clipboard API needs
 * inside a preview iframe.
 */
export const CopyTextButton = ({
    getText,
    label,
    className,
    size = 'm',
    disabled,
}: CopyTextButtonProps) => {
    const [copied, setCopied] = useState(false);

    const handleClick = useCallback(async () => {
        const text = getText();
        if (!text.trim()) return;
        await copyToClipboard(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
    }, [getText]);

    return (
        <Tooltip content={copied ? tt('common.copied') : label} openDelay={TOOLTIP_OPEN_DELAY}>
            <Button
                aria-label={label}
                className={className}
                size={getButtonSize(size)}
                tone="ghost"
                disabled={disabled}
                onClick={() => {
                    handleClick().catch(() => undefined);
                }}
            >
                <Icon data={copied ? CircleCheck : Copy} size={14} />
            </Button>
        </Tooltip>
    );
};
