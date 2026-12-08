import type {FC} from 'react';
import {Label, Tooltip} from '../../core';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';

type CompactTagsProps = {
    tags?: string[];
    maxVisible?: number;
    maxTextLength?: number;
    maxTagWidth?: number;
    size?: 'xs' | 'm';
    gap?: number;
};

const truncateText = (value: string, maxTextLength: number) => {
    if (value.length <= maxTextLength) return value;
    return `${value.slice(0, maxTextLength - 1).trimEnd()}...`;
};

export const CompactTags: FC<CompactTagsProps> = ({
    tags = [],
    maxVisible = 4,
    maxTextLength = 24,
    maxTagWidth = 160,
    size = 'xs',
    gap = size === 'xs' ? 4 : 6,
}) => {
    if (!tags.length) return null;

    const visibleTags = tags.slice(0, maxVisible);
    const hiddenCount = Math.max(0, tags.length - visibleTags.length);
    const tagTextMaxWidth = Math.max(44, maxTagWidth - (size === 'xs' ? 18 : 22));

    return (
        <div style={{display: 'flex', gap, flexWrap: 'wrap', minWidth: 0}}>
            {visibleTags.map((tag, index) => (
                <span
                    key={`${tag}-${index}`}
                    style={{display: 'inline-flex', maxWidth: maxTagWidth, minWidth: 0}}
                >
                    <Tooltip content={tag} openDelay={TOOLTIP_OPEN_DELAY}>
                        <Label theme="normal" size={size}>
                            <span
                                style={{
                                    display: 'inline-block',
                                    maxWidth: tagTextMaxWidth,
                                    minWidth: 0,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    verticalAlign: 'bottom',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                {truncateText(tag, maxTextLength)}
                            </span>
                        </Label>
                    </Tooltip>
                </span>
            ))}
            {hiddenCount > 0 ? (
                <Label theme="utility" size={size}>
                    +{hiddenCount}
                </Label>
            ) : null}
        </div>
    );
};
