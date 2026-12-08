import {Component, type ErrorInfo, type ReactNode} from 'react';
import {Alert, Button} from '../../core';

import {isChunkLoadError} from '../../lib/errors/isChunkLoadError';
import {CHUNK_RELOAD_KEY} from '../../lib/reload/constants';
import {reloadOncePerSession} from '../../lib/reload/reloadOncePerSession';
import {t} from '../../intl';

interface ErrorBoundaryProps {
    children: ReactNode;
    /** Reports what was caught (to the app's error tracker). */
    onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface ErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return {hasError: true, error};
    }

    constructor(props: ErrorBoundaryProps) {
        super(props);
        this.state = {hasError: false, error: null};
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        this.props.onError?.(error, errorInfo);

        if (isChunkLoadError(error)) {
            const shouldReload = reloadOncePerSession(CHUNK_RELOAD_KEY);
            if (shouldReload) {
                window.location.reload();
            }
        }
    }

    handleReload = () => {
        this.setState({hasError: false, error: null});
        window.location.reload();
    };

    render() {
        if (this.state.hasError) {
            return (
                <div style={{padding: 20}}>
                    <Alert
                        theme="danger"
                        message={t('errors.app.withMessage', {
                            message: this.state.error?.message ?? '',
                        })}
                        style={{marginBottom: 16}}
                    />
                    <Button tone="secondary" onClick={this.handleReload}>
                        {t('errors.app.reloadPage')}
                    </Button>
                </div>
            );
        }

        return this.props.children;
    }
}
