import {
    AppStartupBoundary,
    Button,
    DataFetchError,
    EmptyState,
    ErrorBoundary,
    FeatureState,
    Icon,
    RouteErrorPage,
    Spin,
    Text,
} from '@duckbugio/glass-ui';
import {useEffect, useState} from 'react';

import {LockIcon, RocketIcon} from '../icons';
import {Demo, Section} from '../Section';

function Thrower(): never {
    throw new Error('A demo render error');
}

function BoundaryDemo() {
    const [broken, setBroken] = useState(false);
    return (
        <Demo name="ErrorBoundary">
            <div className="gallery-fill">
                <ErrorBoundary key={String(broken)} onError={() => undefined}>
                    {broken ? <Thrower /> : <Text>Children render normally.</Text>}
                </ErrorBoundary>
                <Button tone="secondary" onClick={() => setBroken((value) => !value)}>
                    {broken ? 'Reset' : 'Throw inside'}
                </Button>
            </div>
        </Demo>
    );
}

function StartupDemo() {
    const [ready, setReady] = useState(true);
    useEffect(() => {
        if (ready) return undefined;
        const timer = setTimeout(() => setReady(true), 2500);
        return () => clearTimeout(timer);
    }, [ready]);
    return (
        <Demo name="AppStartupBoundary">
            <Button tone="secondary" onClick={() => setReady(false)}>
                Replay startup
            </Button>
            {ready ? null : (
                <AppStartupBoundary ready={ready} indicator={<Spin size="l" />}>
                    <span />
                </AppStartupBoundary>
            )}
        </Demo>
    );
}

export function States() {
    return (
        <Section id="states" title="States">
            <Demo name="EmptyState">
                <EmptyState
                    title="No items yet"
                    description="Items you create appear here."
                    actions={<Button tone="primary">Create item</Button>}
                />
            </Demo>
            <Demo name="EmptyState, loading">
                <EmptyState title="Loading items" loading />
            </Demo>
            <Demo name="FeatureState">
                <FeatureState
                    icon={<Icon data={RocketIcon} size={28} />}
                    title="Deployments"
                    description="Connect a pipeline to see deployments."
                    action={<Button tone="secondary">Connect</Button>}
                />
            </Demo>
            <Demo name="FeatureState, danger">
                <FeatureState
                    icon={<Icon data={LockIcon} size={28} />}
                    title="No access"
                    description="Ask an owner for access."
                    tone="danger"
                />
            </Demo>
            <Demo name="DataFetchError">
                <DataFetchError
                    errorMessage="Could not load items"
                    description="The server did not answer."
                    onRetry={() => undefined}
                />
            </Demo>
            <BoundaryDemo />
            <StartupDemo />
            <Demo name="RouteErrorPage" wide>
                <div className="gallery-frame gallery-fill">
                    <RouteErrorPage error={new Error('Page not found')} homeHref="#states" />
                </div>
            </Demo>
        </Section>
    );
}
