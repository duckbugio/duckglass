import {House, RotateCcw, TriangleAlert} from '../../lib/icons';
import {Button} from '../../core';
import {useEffect, useMemo, useState} from 'react';

import {getErrorMessage} from '../../lib/errors/getErrorMessage';
import {isChunkLoadError} from '../../lib/errors/isChunkLoadError';
import {CHUNK_RELOAD_KEY} from '../../lib/reload/constants';
import {reloadOncePerSession, wasReloadedThisSession} from '../../lib/reload/reloadOncePerSession';
import {useLinkProps} from '../../navigation/NavigationContext';
import {t} from '../../intl';
import {useEmptyStateIcon} from '../EmptyState/emptyStateIconContext';
import {PageContainer} from '../../settings/PageContainer';
import {RouteErrorDetails} from './RouteErrorDetails';
import './RouteErrorPage.scss';
import {isDevBuild} from '../../platform/buildEnv';

/** A router's error response (react-router's `isRouteErrorResponse` shape). */
const isErrorResponse = (error: unknown): error is {status: number; statusText: string} =>
    typeof error === 'object' &&
    error !== null &&
    typeof (error as {status?: unknown}).status === 'number' &&
    typeof (error as {statusText?: unknown}).statusText === 'string';

const getErrorContent = (error: unknown, isChunkError: boolean, alreadyReloaded: boolean) => {
    if (isChunkError) {
        return {
            title: t('errors.route.updateLoadFailed'),
            description: alreadyReloaded
                ? t('errors.route.staleFilesPersistent')
                : t('errors.route.staleFilesAfterUpdate'),
        };
    }
    if (isErrorResponse(error)) {
        if (error.status === 404) {
            return {
                title: t('errors.route.notFoundTitle'),
                description: t('errors.route.notFoundDescription'),
            };
        }
        return {
            title: t('errors.route.appTitle'),
            description: `${error.status} ${error.statusText}`.trim(),
        };
    }
    return {
        title: t('errors.route.appOccurred'),
        description: t('errors.route.tryReloadOrHome'),
    };
};

export type RouteErrorPageProps = {
    /** What the route threw: the router's error (`useRouteError()`), an error or a response. */
    error: unknown;
    /** Where "Go home" leads. */
    homeHref?: string;
};

/** The page a route shows when it fails: reload, go home, and details in development. */
export const RouteErrorPage = ({error, homeHref = '/'}: RouteErrorPageProps) => {
    const sectionIcon = useEmptyStateIcon();
    const linkProps = useLinkProps();
    const [showDetails, setShowDetails] = useState(false);

    const isChunkError = isChunkLoadError(error);

    const [alreadyReloaded, setAlreadyReloaded] = useState(() => {
        return wasReloadedThisSession(CHUNK_RELOAD_KEY);
    });

    useEffect(() => {
        if (!isChunkError) return;
        const shouldReload = reloadOncePerSession(CHUNK_RELOAD_KEY);
        setAlreadyReloaded(wasReloadedThisSession(CHUNK_RELOAD_KEY));
        if (!shouldReload) return;
        window.location.reload();
    }, [isChunkError]);

    const {title, description} = useMemo(
        () => getErrorContent(error, isChunkError, alreadyReloaded),
        [alreadyReloaded, error, isChunkError],
    );

    const errorMessage = useMemo(() => getErrorMessage(error), [error]);

    return (
        <PageContainer paddingTop={0}>
            <main className="dg-route-error-page">
                <div className="dg-route-error-page__content">
                    <div className="dg-route-error-page__scene" aria-hidden="true">
                        {sectionIcon ?? <TriangleAlert size={48} />}
                    </div>

                    <div className="dg-route-error-page__message" role="alert">
                        <h1 className="dg-route-error-page__title">{title}</h1>
                        <p className="dg-route-error-page__description">{description}</p>
                    </div>

                    <div className="dg-route-error-page__actions">
                        <Button
                            className="dg-route-error-page__primary-action"
                            size="lg"
                            tone="primary"
                            onClick={() => window.location.reload()}
                        >
                            <span className="dg-ui-button__icon">
                                <RotateCcw size={18} aria-hidden="true" />
                            </span>
                            {t('common.reloadPage')}
                        </Button>
                        <Button size="lg" tone="secondary" {...linkProps(homeHref)}>
                            <span className="dg-ui-button__icon">
                                <House size={18} aria-hidden="true" />
                            </span>
                            {t('common.goHome')}
                        </Button>
                    </div>

                    {isDevBuild() ? (
                        <RouteErrorDetails
                            showDetails={showDetails}
                            errorMessage={errorMessage ?? null}
                            error={error}
                            onToggleDetails={() => setShowDetails((prev) => !prev)}
                        />
                    ) : null}
                </div>
            </main>
        </PageContainer>
    );
};
