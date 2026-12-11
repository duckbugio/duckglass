import {isElement} from '../../lib/dom/guards';
import {type ReactNode, type RefObject, createContext, useContext, useRef} from 'react';
import {t} from '../../intl';
import {useOptionalLayoutMedia} from '../../layout/layoutMediaContext';
import {getCompactMediaQuery} from '../../layout/breakpoints';
import {useMediaQuery} from '../../lib/useMediaQuery';
import {isIPad} from '../../platform/platform';
import {usePullRefreshGesture} from './usePullRefreshGesture';
import './PullToRefresh.scss';

export type RefreshList = () => Promise<unknown>;

/** What a custom indicator draws: the pull progress (0 to 1) and whether a refresh runs. */
export type PullRefreshState = {progress: number; refreshing: boolean};

/**
 * Draws the pull indicator. A refresh ends when the request settles and one iteration of a CSS
 * animation on an element marked `data-pull-refresh-cycle` has finished (immediately under
 * Reduce Motion), so a fast response does not flash the indicator.
 */
export type PullRefreshIndicator = (state: PullRefreshState) => ReactNode;

// Announced while the refresh runs; decorative while the user pulls.
const stageProps = (refreshing: boolean) =>
    refreshing
        ? {role: 'status' as const, 'aria-label': t('common.refresh')}
        : {'aria-hidden': true as const};

const defaultIndicator: PullRefreshIndicator = ({refreshing}) => (
    <span
        className="dg-pull-to-refresh__spinner"
        data-pull-refresh-cycle=""
        data-active={refreshing || undefined}
    />
);

/** The app's indicator for every pull-to-refresh that names none (an app's mascot, for one). */
export const PullRefreshIndicatorContext = createContext<PullRefreshIndicator | null>(null);

export const usePullToRefresh = <T extends HTMLElement = HTMLDivElement>(
    onRefresh?: RefreshList,
    existingRef?: RefObject<T | null>,
    indicatorOverride?: PullRefreshIndicator,
) => {
    const appIndicator = useContext(PullRefreshIndicatorContext);
    const renderIndicator = indicatorOverride ?? appIndicator ?? defaultIndicator;
    const fallbackRef = useRef<T>(null);
    const ref = existingRef ?? fallbackRef;
    const layout = useOptionalLayoutMedia();
    const narrow = useMediaQuery(getCompactMediaQuery());
    const touch = useMediaQuery('(any-pointer: coarse)');
    const refresh = (layout?.isMobileLayout ?? narrow) || touch || isIPad() ? onRefresh : undefined;
    const pull = usePullRefreshGesture(refresh, ref);
    const gestureProps = refresh
        ? {
              ref,
              'data-pull-to-refresh': '',
              onTouchStart: pull.onTouchStart,
              onTouchEnd: pull.onTouchEnd,
              onTouchCancel: pull.onTouchCancel,
          }
        : {ref};
    const indicatorStyle = {
        height: pull.distance,
        '--dg-pull-refresh-progress': pull.progress,
    };
    const indicator = refresh && pull.distance > 0 && (
        <div
            className="dg-pull-to-refresh__indicator"
            data-refreshing={pull.refreshing || undefined}
            style={indicatorStyle}
            onAnimationIteration={(event) => {
                if (isElement(event.target) && event.target.closest('[data-pull-refresh-cycle]'))
                    pull.finishAnimation();
            }}
        >
            <span className="dg-pull-to-refresh__stage" {...stageProps(pull.refreshing)}>
                {renderIndicator({progress: pull.progress, refreshing: pull.refreshing})}
            </span>
        </div>
    );
    return {gestureProps, indicator, refreshing: Boolean(refresh && pull.refreshing)};
};

/** A list boundary that leaves scrolling to its existing viewport. */
export const PullToRefresh = ({
    children,
    className,
    fill,
    onRefresh,
    indicator: renderIndicator,
}: {
    children: ReactNode;
    className?: string;
    fill?: boolean;
    onRefresh?: RefreshList;
    /** Replaces the neutral spinner (an app's mascot, for one). */
    indicator?: PullRefreshIndicator;
}) => {
    const {gestureProps, indicator, refreshing} = usePullToRefresh(
        onRefresh,
        undefined,
        renderIndicator,
    );
    return (
        <div
            className={[className, fill && 'dg-pull-to-refresh--fill'].filter(Boolean).join(' ')}
            aria-busy={refreshing || undefined}
            {...gestureProps}
        >
            {indicator}
            {children}
        </div>
    );
};
