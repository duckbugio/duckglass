import {Children, useCallback} from 'react';
import {Card, Flex, Icon, Text as KitText, Tooltip} from '../../core';

import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {ChevronRight, type IconSource} from '../../lib/icons';

import './ItemCardTwoRows.scss';

type IconData = IconSource;

/**
 * Two lines: 1) name, status, buttons (buttons are visible when hovering);
 * 2) other data (transmitted as children, without labels - icons / secondary color).
 * When clicking on a block, an onCardClick is called (for example, opening an editing modular).
 */
type ItemCardTwoRowsProps = {
    className?: string;
    leading?: React.ReactNode;
    title: React.ReactNode;
    /** Optional content to the left of the title (e.g. status indicator) */
    titlePrefix?: React.ReactNode;
    badge?: React.ReactNode;
    /**
     * The row's key figure in the top right corner, plain secondary text beside the actions
     * (a role, a time, a count). Not a badge: rows carry no status pills.
     */
    corner?: React.ReactNode;
    actions: React.ReactNode;
    /** Do not reserve a place on the right under the buttons (badge will press to the right edge) */
    reserveActionsSpace?: boolean;
    children: React.ReactNode;
    /** When clicking on the card (not on the buttons) – for example, open editing */
    onCardClick?: () => void;
};

function ItemCardClickableArea({
    onCardClick,
    children,
}: {
    onCardClick?: () => void;
    children: React.ReactNode;
}) {
    const handleClick = useCallback(() => {
        if (!onCardClick) return;
        if (
            typeof document.getSelection === 'function' &&
            document.getSelection()?.toString().trim()
        )
            return;
        onCardClick();
    }, [onCardClick]);
    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onCardClick?.();
            }
        },
        [onCardClick],
    );
    return (
        <div
            className="dg-item-card-two-rows__area"
            onClick={handleClick}
            role={onCardClick ? 'button' : undefined}
            tabIndex={onCardClick ? 0 : undefined}
            onKeyDown={onCardClick ? handleKeyDown : undefined}
        >
            {children}
            {onCardClick ? (
                <Icon data={ChevronRight} size={22} className="dg-item-card-two-rows__chevron" />
            ) : null}
        </div>
    );
}

function TitleAndBadgeBlock({title, badge}: {title: React.ReactNode; badge?: React.ReactNode}) {
    return (
        <div
            style={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
            }}
        >
            <div
                style={{
                    flex: badge ? '0 1 auto' : 1,
                    minWidth: 0,
                    display: 'flex',
                    alignItems: 'center',
                    minHeight: 20,
                }}
            >
                {typeof title === 'string' || typeof title === 'number' ? (
                    <Tooltip
                        content={String(title)}
                        openDelay={TOOLTIP_OPEN_DELAY}
                        placement="bottom-start"
                    >
                        <span
                            style={{
                                minWidth: 0,
                                maxWidth: '100%',
                                ...(badge ? {} : {flex: 1}),
                            }}
                        >
                            <KitText variant="subheader-2" ellipsis>
                                {title}
                            </KitText>
                        </span>
                    </Tooltip>
                ) : (
                    title
                )}
            </div>
            {badge}
        </div>
    );
}

function ItemCardHeaderRow({
    title,
    titlePrefix,
    badge,
    corner,
    actions,
    reserveActionsSpace,
}: {
    title: React.ReactNode;
    titlePrefix?: React.ReactNode;
    badge?: React.ReactNode;
    corner?: React.ReactNode;
    actions: React.ReactNode;
    reserveActionsSpace: boolean;
}) {
    return (
        <div className="dg-item-card-two-rows__header">
            <div className="dg-item-card-two-rows__title">
                {titlePrefix === null || titlePrefix === undefined ? null : (
                    <div
                        style={{
                            flexShrink: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            minWidth: 20,
                            minHeight: 20,
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                minWidth: 10,
                                minHeight: 10,
                            }}
                        >
                            {titlePrefix}
                        </div>
                    </div>
                )}
                <TitleAndBadgeBlock title={title} badge={badge} />
            </div>
            {corner === null || corner === undefined ? null : (
                <KitText
                    variant="body-2"
                    color="secondary"
                    className="dg-item-card-two-rows__corner"
                >
                    {corner}
                </KitText>
            )}
            <div
                className={[
                    'dg-item-card-two-rows__actions',
                    reserveActionsSpace ? 'dg-item-card-two-rows__actions--reserved' : '',
                ]
                    .filter(Boolean)
                    .join(' ')}
                onClick={(e) => e.stopPropagation()}
            >
                {actions}
            </div>
        </div>
    );
}

export function ItemCardTwoRows({
    className,
    leading,
    title,
    titlePrefix,
    badge,
    corner,
    actions,
    reserveActionsSpace = true,
    children,
    onCardClick,
}: ItemCardTwoRowsProps) {
    return (
        <div className={['dg-item-card-two-rows', className].filter(Boolean).join(' ')}>
            <Card view="outlined" padding="none" className="dg-item-card-neon">
                <ItemCardClickableArea onCardClick={onCardClick}>
                    <div className={leading ? 'dg-item-card-two-rows__with-leading' : undefined}>
                        {leading ? (
                            <div className="dg-item-card-two-rows__leading">{leading}</div>
                        ) : null}
                        <div className="dg-item-card-two-rows__content">
                            <ItemCardHeaderRow
                                title={title}
                                titlePrefix={titlePrefix}
                                badge={badge}
                                corner={corner}
                                actions={actions}
                                reserveActionsSpace={reserveActionsSpace}
                            />
                            <Flex
                                className="dg-item-card-two-rows__details"
                                alignItems="center"
                                gap={3}
                                wrap="wrap"
                            >
                                {children}
                            </Flex>
                        </div>
                    </div>
                </ItemCardClickableArea>
            </Card>
        </div>
    );
}

/**
 * A list of items as one grouped card, as in the system's Settings: rows with a hairline between
 * them, a chevron on those that open. Nothing while it has no items.
 */
export function ItemCardList({children}: {children: React.ReactNode}) {
    if (!Children.toArray(children).length) return null;
    return <div className="dg-item-card-list">{children}</div>;
}

/** One value of the second line: optional icon + text. tooltip is shown when hovering (what is this field). */
type MetaValueProps = {
    icon?: IconData;
    value: React.ReactNode;
    /** The tip when hovering - the name of the field, so it is clear that it is */
    tooltip?: string;
};

export function MetaValue({icon, value, tooltip}: MetaValueProps) {
    const content = tooltip ? `${tooltip}: ${String(value)}` : undefined;
    // A long value (an address, a connection string) ends with an ellipsis, never a hard cut.
    const inner = (
        <KitText variant="body-2" color="secondary" className="dg-item-card-two-rows__meta">
            {icon ? <Icon data={icon} size={12} /> : null}
            <span className="dg-item-card-two-rows__meta-text">{value}</span>
        </KitText>
    );
    if (content) {
        return (
            <Tooltip content={content} openDelay={TOOLTIP_OPEN_DELAY}>
                <span className="dg-item-card-two-rows__meta">{inner}</span>
            </Tooltip>
        );
    }
    return inner;
}
