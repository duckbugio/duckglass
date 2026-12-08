import {
    type PropsWithChildren,
    type ReactNode,
    createContext,
    useContext,
    useEffect,
    useState,
} from 'react';
import {createPortal} from 'react-dom';
import {Button, Loader} from '../../core';
import {t} from '../../intl';
import './AppStartupBoundary.scss';

const StartupContext = createContext(false);

export const useAppStarting = () => useContext(StartupContext);

export type AppStartupBoundaryProps = PropsWithChildren<{
    /** The app's own start (session, settings) is done. */
    ready: boolean;
    onReady?: () => void;
    /**
     * How many first loads the mounted page still waits for (the app counts them, for
     * example requests with observers and no data yet). The splash stays while it is above 0.
     */
    pending?: number;
    /** Reveal as soon as `ready`, whatever is pending. */
    ignorePending?: boolean;
    /** What the splash shows; a spinner by default. */
    indicator?: ReactNode;
    /** A second way out (a network setting), offered after `recoveryDelay` ms. */
    recoveryAction?: ReactNode;
    recoveryDelay?: number;
}>;

/** Mounts the page behind the splash so its dependent loads can start normally. */
export function AppStartupBoundary({
    ready,
    onReady,
    pending = 0,
    ignorePending = false,
    indicator,
    recoveryAction,
    recoveryDelay = 5_000,
    children,
}: AppStartupBoundaryProps) {
    const [revealed, setRevealed] = useState(false);
    const [slow, setSlow] = useState(false);
    const [recoveryVisible, setRecoveryVisible] = useState(false);

    useEffect(() => {
        if (revealed || !ready || (!ignorePending && pending > 0)) return undefined;
        // A resolved parent query may enable another query on the next commit.
        // Wait for that commit, not an arbitrary minimum splash duration.
        let frame = requestAnimationFrame(() => {
            frame = requestAnimationFrame(() => setRevealed(true));
        });
        return () => cancelAnimationFrame(frame);
    }, [ready, pending, revealed, ignorePending]);

    useEffect(() => {
        if (revealed) {
            onReady?.();
            return undefined;
        }
        const timer = setTimeout(() => setSlow(true), 30_000);
        return () => clearTimeout(timer);
    }, [revealed, onReady]);

    useEffect(() => {
        if (revealed || !recoveryAction) return undefined;
        const timer = setTimeout(() => setRecoveryVisible(true), recoveryDelay);
        return () => clearTimeout(timer);
    }, [revealed, recoveryAction, recoveryDelay]);

    return (
        <StartupContext.Provider value={!revealed}>
            <div
                className={`dg-startup-content${revealed ? ' dg-startup-content--ready' : ''}`}
                inert={!revealed}
                aria-hidden={!revealed || undefined}
            >
                {children}
            </div>
            {!revealed &&
                createPortal(
                    <div className="dg-startup-splash">
                        <div className="dg-startup-splash__indicator">
                            {indicator ?? <Loader size="l" />}
                        </div>
                        {(recoveryVisible || slow) && (
                            <div className="dg-startup-splash__actions">
                                {slow && (
                                    <Button
                                        tone="primary"
                                        size="lg"
                                        onClick={() => window.location.reload()}
                                    >
                                        {t('common.retry')}
                                    </Button>
                                )}
                                {recoveryVisible && recoveryAction}
                            </div>
                        )}
                    </div>,
                    document.body,
                )}
        </StartupContext.Provider>
    );
}
