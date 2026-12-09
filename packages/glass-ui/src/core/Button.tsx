import {type ButtonHTMLAttributes, type MouseEventHandler, type ReactNode, forwardRef} from 'react';
import type {GlassIcon} from '@duckbugio/glass-icons';
import {APP_ICON_SYMBOLS, AppIcon, type AppIconName} from './AppIcon';
import {SvgIcon, isGlassIcon} from '../lib/icons';
import {NativeButton} from './NativeButton';
import './Button.scss';

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLElement>, 'onClick'> & {
    /**
     * Opt a stationary action into a system control (scrolling contexts keep the DOM button).
     * `true` draws the SF Symbol of `icon`; a `GlassIcon` names the symbol when the web content
     * is drawn by `children`. A button with no symbol stays on the web.
     */
    native?: boolean | GlassIcon;
    /** `success` confirms finished work; `tinted` is the step of a list row, where the raised `secondary` has no contrast. */
    tone?: 'primary' | 'success' | 'secondary' | 'tinted' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    /** A kit icon by name, or any `GlassIcon` (its SF Symbol is the native control's). */
    icon?: AppIconName | GlassIcon;
    leadingIcon?: ReactNode;
    trailingIcon?: ReactNode;
    loading?: boolean;
    /**
     * While `loading`, a tap still reaches `onClick`: work the same control can stop (read-aloud
     * preparing its voice; build 1363). Otherwise a loading button takes no taps.
     */
    stoppable?: boolean;
    fullWidth?: boolean;
    selected?: boolean;
    href?: string;
    target?: string;
    rel?: string;
    onClick?: MouseEventHandler<HTMLElement>;
};

export function getButtonSize(size: string) {
    if (size === 's' || size === 'sm') return 'sm';
    if (size === 'm' || size === 'md') return 'md';
    return 'lg';
}
function leadingContent({
    loading,
    leadingIcon,
    icon,
    size,
}: Pick<ButtonProps, 'loading' | 'leadingIcon' | 'icon' | 'size'>) {
    if (loading) return <span className="dg-ui-button__spinner" aria-hidden="true" />;
    if (leadingIcon) return leadingIcon;
    if (!icon) return null;
    const px = size === 'sm' ? 16 : 18;
    return isGlassIcon(icon) ? (
        <SvgIcon icon={icon} size={px} />
    ) : (
        <AppIcon name={icon} size={px} />
    );
}

/** The SF Symbol of a button's icon. */
export const buttonIconSymbol = (icon: ButtonProps['icon']): string => {
    if (!icon) return '';
    return isGlassIcon(icon) ? icon.symbol : APP_ICON_SYMBOLS[icon];
};

/** The SF Symbol a `native` button draws: the given icon's, else its `icon`'s; '' stays web. */
const nativeSymbol = (native: ButtonProps['native'], icon: ButtonProps['icon']) => {
    if (isGlassIcon(native)) return native.symbol;
    return native ? buttonIconSymbol(icon) : '';
};
function buttonBehavior(props: ButtonProps, unavailable: boolean) {
    const link = props.href !== undefined;
    return {
        type: link ? undefined : props.type,
        href: unavailable ? undefined : props.href,
        disabled: link ? undefined : unavailable,
        tabIndex: unavailable && link ? -1 : props.tabIndex,
        onClick: ((event) => {
            if (unavailable) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            props.onClick?.(event);
        }) as MouseEventHandler<HTMLElement>,
        onAuxClick: unavailable
            ? (event: React.MouseEvent<HTMLElement>) => event.preventDefault()
            : props.onAuxClick,
        onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
            if (unavailable) {
                if (event.key === 'Enter' || event.key === ' ') event.preventDefault();
                return;
            }
            props.onKeyDown?.(event);
        },
    };
}

type BaseProps = ButtonProps & {iconOnly?: boolean};

/**
 * A loading button takes no taps unless it is `stoppable`; an icon-only button shows its
 * spinner in place of the icon, never over it (build 1363).
 */
function buttonState(
    disabled: boolean | undefined,
    loading: boolean,
    stoppable: boolean,
    iconOnly: boolean | undefined,
    children: ReactNode,
) {
    return {
        unavailable: disabled === true || (loading && !stoppable),
        label: iconOnly && loading ? null : children,
    };
}
const ButtonDom = forwardRef<HTMLElement, BaseProps>(function Button(
    {
        tone = 'secondary',
        size = 'md',
        icon,
        leadingIcon,
        trailingIcon,
        loading = false,
        stoppable = false,
        fullWidth,
        selected,
        className,
        children,
        disabled,
        type = 'button',
        href,
        target,
        rel,
        iconOnly,
        onClick,
        ...props
    },
    ref,
) {
    const {unavailable, label} = buttonState(disabled, loading, stoppable, iconOnly, children);
    const Component = href === undefined ? 'button' : 'a';
    const base = iconOnly ? 'dg-ui-icon-button' : 'dg-ui-button';
    return (
        <Component
            {...props}
            role={props.role ?? (Component === 'a' ? 'link' : undefined)}
            ref={ref as React.Ref<HTMLButtonElement & HTMLAnchorElement>}
            target={target}
            rel={rel}
            {...buttonBehavior({...props, type, href, onClick}, unavailable)}
            aria-disabled={unavailable || undefined}
            aria-busy={loading || undefined}
            data-tone={tone}
            data-size={size}
            data-selected={selected ?? undefined}
            data-full-width={fullWidth ?? undefined}
            className={[base, `${base}--${tone}`, `${base}--${size}`, className]
                .filter(Boolean)
                .join(' ')}
        >
            {leadingContent({loading, leadingIcon, icon, size})}
            {label ? <span className="dg-ui-button__label">{label}</span> : null}
            {trailingIcon}
        </Component>
    );
});
const ButtonBase = forwardRef<HTMLElement, BaseProps>(function ButtonPresentation(
    {native, ...props},
    ref,
) {
    const label = props['aria-label'] ?? (typeof props.children === 'string' ? props.children : '');
    const symbol = nativeSymbol(native, props.icon);
    if (!symbol || !label || props.href) return <ButtonDom {...props} ref={ref} />;
    return (
        <NativeButton
            forwardedRef={ref}
            symbol={symbol}
            label={label}
            iconOnly={props.iconOnly === true}
            loading={props.loading === true}
            disabled={props.disabled === true}
            prominent={props.tone === 'primary' || props.tone === 'success'}
        >
            {(anchor, attributes) => <ButtonDom {...props} {...attributes} ref={anchor} />}
        </NativeButton>
    );
});

export const Button = ButtonBase;

export const IconButton = forwardRef<
    HTMLElement,
    ButtonProps & {iconContent?: ReactNode; label?: string; active?: boolean}
>(function IconButtonControl({iconContent, label, active, tone = 'ghost', ...props}, ref) {
    return (
        <ButtonBase
            {...props}
            tone={tone}
            ref={ref}
            iconOnly
            leadingIcon={iconContent ?? props.leadingIcon}
            aria-label={props['aria-label'] ?? label}
            selected={props.selected ?? active}
        />
    );
});
