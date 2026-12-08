import {Flex, Skeleton} from '../../core';
import {t} from '../../intl';
import {ItemCardTwoRows} from './ItemCardTwoRows';

/** Keep loading rows in the same card, header and metadata tracks as their content. */
export function ItemCardTwoRowsSkeleton({
    count = 4,
    actionsWidth = 72,
    actionsHeight = 20,
    badgeWidth = 0,
}: {
    count?: number;
    actionsWidth?: number;
    actionsHeight?: number;
    badgeWidth?: number;
}) {
    return (
        <Flex direction="column" gap={3} role="status" aria-label={t('common.loading')} aria-busy>
            {Array.from({length: count}, (_, index) => (
                <ItemCardTwoRows
                    key={index}
                    className="dg-item-card-two-rows--loading"
                    title={<Skeleton style={{height: 18, width: '65%'}} />}
                    badge={
                        badgeWidth ? (
                            <Skeleton style={{height: 20, width: badgeWidth}} />
                        ) : undefined
                    }
                    reserveActionsSpace={actionsWidth > 0}
                    actions={
                        actionsWidth ? (
                            <Skeleton style={{height: actionsHeight, width: actionsWidth}} />
                        ) : null
                    }
                >
                    <Skeleton style={{height: 20, width: 140}} />
                    <Skeleton style={{height: 20, width: 80}} />
                </ItemCardTwoRows>
            ))}
        </Flex>
    );
}
