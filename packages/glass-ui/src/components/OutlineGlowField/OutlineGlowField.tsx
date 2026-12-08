import {type InputHTMLAttributes, type ReactNode, forwardRef} from 'react';
import {useLiquidGlassMaterial} from '../../lib/useLiquidGlassMaterial';
import './OutlineGlowField.scss';

export type OutlineGlowFieldState = 'idle' | 'typing' | 'pending';

type OutlineGlowFieldFrameProps = {
    action?: ReactNode;
    busy?: boolean;
    children: ReactNode;
    className?: string;
    state?: OutlineGlowFieldState;
    variant: 'input' | 'textarea';
};

/**
 * Owned DuckBug field shell with a restrained animated contour and inner glow.
 * The frame is exported so compound controls (for example the assistant
 * composer) can share the exact same visual contract as plain inputs.
 */
export const OutlineGlowFieldFrame = ({
    action,
    busy = false,
    children,
    className,
    state = 'idle',
    variant,
}: OutlineGlowFieldFrameProps) => {
    const glassMaterial = useLiquidGlassMaterial();
    return (
        <div
            className={['dg-outline-glow-field', `dg-outline-glow-field--${variant}`, className]
                .filter(Boolean)
                .join(' ')}
            data-glass-material={glassMaterial || undefined}
            data-state={state}
            aria-busy={busy || undefined}
        >
            <span className="dg-outline-glow-field__glow" aria-hidden="true" />
            {children}
            {action ? <span className="dg-outline-glow-field__action">{action}</span> : null}
        </div>
    );
};

export type OutlineGlowInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & {
    action?: ReactNode;
    busy?: boolean;
    containerClassName?: string;
    state?: OutlineGlowFieldState;
};

export const OutlineGlowInput = forwardRef<HTMLInputElement, OutlineGlowInputProps>(
    ({action, busy, className, containerClassName, state, ...props}, ref) => (
        <OutlineGlowFieldFrame
            action={action}
            busy={busy}
            className={containerClassName}
            state={state}
            variant="input"
        >
            <input
                {...props}
                ref={ref}
                className={['dg-outline-glow-field__control', className].filter(Boolean).join(' ')}
            />
        </OutlineGlowFieldFrame>
    ),
);
