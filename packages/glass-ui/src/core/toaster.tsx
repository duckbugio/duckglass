import {
    type CSSProperties,
    type PropsWithChildren,
    type ReactNode,
    createContext,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';
import {createPortal} from 'react-dom';
import {CircleAlert, CircleCheck, CodeMerge, Info, TriangleAlert, X} from '../lib/icons';
import {t} from '../intl';
import {useOverlayLayer} from './useOverlayLayer';
import {useTopPresentationDocument} from '../native/NativePresentation';
import {useToastPlacement} from './useToastPlacement';

export type ToastOptions = {
    name: string;
    title: ReactNode;
    content?: ReactNode;
    theme?: string;
    autoHiding?: number;
};

export class Toaster {
    private items = new Map<string, ToastOptions>();
    private listeners = new Set<() => void>();

    add(item: ToastOptions) {
        this.items.set(item.name, item);
        this.emit();
        if (item.autoHiding !== 0) {
            window.setTimeout(() => this.remove(item.name), item.autoHiding ?? 5000);
        }
    }

    remove(name: string) {
        this.items.delete(name);
        this.emit();
    }

    subscribe(listener: () => void) {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    snapshot() {
        return [...this.items.values()];
    }

    private emit() {
        this.listeners.forEach((listener) => listener());
    }
}

export type ToasterPublicMethods = Pick<Toaster, 'add' | 'remove'>;

export const defaultToaster = new Toaster();
const ToasterContext = createContext<Toaster>(defaultToaster);

export const ToasterProvider = ({toaster, children}: PropsWithChildren<{toaster: Toaster}>) => (
    <ToasterContext.Provider value={toaster}>{children}</ToasterContext.Provider>
);

export const useToaster = () => useContext(ToasterContext);

const toastIcons = {
    success: CircleCheck,
    merged: CodeMerge,
    danger: CircleAlert,
    warning: TriangleAlert,
    info: Info,
};

const sparkAngles = [0, 44, 92, 136, 183, 222, 268, 318];
const MergeFireworks = () => (
    <span className="dg-toast__fireworks" aria-hidden="true">
        {['violet', 'gold'].map((color) => (
            <span key={color} className="dg-toast__firework" data-color={color}>
                {sparkAngles.map((angle) => (
                    <span
                        key={angle}
                        className="dg-toast__spark"
                        style={{'--dg-spark-angle': `${angle}deg`} as CSSProperties}
                    />
                ))}
            </span>
        ))}
    </span>
);

const ToastItem = ({toast, onClose}: {toast: ToastOptions; onClose: () => void}) => {
    const ref = useRef<HTMLElement>(null);
    const captureFocus = useOverlayLayer({
        open: true,
        ref,
        onClose,
        passive: true,
        notification: true,
        dismissible: false,
        restoreFocus: true,
    });
    const theme = toast.theme ?? 'info';
    const StatusIcon = toastIcons[theme as keyof typeof toastIcons] ?? Info;
    return (
        <article className="dg-toast" data-theme={theme} ref={ref} onFocusCapture={captureFocus}>
            {theme === 'merged' ? (
                <>
                    <span className="dg-toast__merge-pattern" aria-hidden="true">
                        <CodeMerge />
                        <CodeMerge />
                        <CodeMerge />
                        <CodeMerge />
                    </span>
                    <MergeFireworks />
                </>
            ) : null}
            <span className="dg-toast__status" aria-hidden="true">
                <StatusIcon size={18} strokeWidth={1.8} />
            </span>
            <div className="dg-toast__content">
                <strong>{toast.title}</strong>
                {toast.content ? <p>{toast.content}</p> : null}
            </div>
            <button
                className="dg-toast__close"
                type="button"
                aria-label={t('common.close')}
                onClick={onClose}
            >
                <X size={16} aria-hidden="true" />
            </button>
        </article>
    );
};

export const ToasterComponent = () => {
    const portalDocument = useTopPresentationDocument();
    const toaster = useToaster();
    const [, setRevision] = useState(0);
    useEffect(() => toaster.subscribe(() => setRevision((current) => current + 1)), [toaster]);
    const items = toaster.snapshot();
    const viewport = useRef<HTMLElement>(null);
    useToastPlacement(viewport, portalDocument, items.length > 0);
    return createPortal(
        <section
            ref={viewport}
            className="dg-toaster"
            aria-live="polite"
            aria-label="Notifications"
        >
            {items.map((toast) => (
                <ToastItem
                    key={toast.name}
                    toast={toast}
                    onClose={() => toaster.remove(toast.name)}
                />
            ))}
        </section>,
        portalDocument.body,
    );
};
