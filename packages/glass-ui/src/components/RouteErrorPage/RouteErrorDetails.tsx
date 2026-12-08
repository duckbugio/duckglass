import {ChevronDown} from '../../lib/icons';
import {Button} from '../../core';
import {t} from '../../intl';

interface RouteErrorDetailsProps {
    showDetails: boolean;
    errorMessage: string | null;
    error: unknown;
    onToggleDetails: () => void;
}

export const RouteErrorDetails = ({
    showDetails,
    errorMessage,
    error,
    onToggleDetails,
}: RouteErrorDetailsProps) => (
    <div className="dg-route-error-page__details">
        <Button
            className="dg-route-error-page__details-toggle"
            size="md"
            tone="ghost"
            aria-expanded={showDetails}
            aria-controls="route-error-details-content"
            onClick={onToggleDetails}
        >
            {showDetails ? t('errors.route.hideDetails') : t('errors.route.showDetails')}
            <span className="dg-ui-button__icon">
                <ChevronDown
                    className="dg-route-error-page__details-chevron"
                    size={16}
                    aria-hidden="true"
                />
            </span>
        </Button>
        {showDetails ? (
            <pre id="route-error-details-content" className="dg-route-error-page__details-content">
                {errorMessage
                    ? t('errors.route.detailsWithMessage', {details: errorMessage})
                    : String(error)}
            </pre>
        ) : null}
    </div>
);
