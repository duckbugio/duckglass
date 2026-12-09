import {type IconSource, iconData} from '../lib/icons';
import {
    type CSSProperties,
    type ComponentType,
    type ElementType,
    type HTMLAttributes,
    type ReactNode,
    type SVGProps,
    createElement,
} from 'react';
/** An icon component. Props that take an icon accept `IconSource`: this or a `GlassIcon`. */
export type IconData = ComponentType<SVGProps<SVGSVGElement>>;
export type {IconSource};

const joinClassNames = (...classNames: Array<string | false | null | undefined>): string =>
    classNames.filter(Boolean).join(' ');

/** The type ramp of `Text`. */
export type TextVariant =
    | 'body-1'
    | 'body-2'
    | 'body-3'
    | 'caption-1'
    | 'caption-2'
    | 'subheader-1'
    | 'subheader-2'
    | 'subheader-3'
    | 'header-1'
    | 'header-2';

/** The text colours of `Text`; `brand` and `info` are the accent's text tone. */
export type TextColor =
    | 'primary'
    | 'secondary'
    | 'hint'
    | 'complementary'
    | 'danger'
    | 'warning'
    | 'success'
    | 'brand'
    | 'info';

export type TextProps = Omit<HTMLAttributes<HTMLElement>, 'color'> & {
    as?: ElementType;
    variant?: TextVariant;
    color?: TextColor;
    ellipsis?: boolean;
};

export const Text = ({
    as = 'span',
    variant = 'body-1',
    color = 'primary',
    ellipsis,
    className,
    ...props
}: TextProps) =>
    createElement(as, {
        ...props,
        className: joinClassNames(
            'dg-text',
            `dg-text--${variant}`,
            `dg-text--${color}`,
            ellipsis && 'dg-text--ellipsis',
            className,
        ),
    });

type FlexProps = HTMLAttributes<HTMLDivElement> & {
    direction?: CSSProperties['flexDirection'];
    alignItems?: CSSProperties['alignItems'];
    justifyContent?: CSSProperties['justifyContent'];
    gap?: CSSProperties['gap'];
    wrap?: boolean | CSSProperties['flexWrap'];
};

const spacingValue = (value: CSSProperties['gap']): CSSProperties['gap'] =>
    typeof value === 'number' ? `${value * 4}px` : value;

const flexWrapValue = (wrap: FlexProps['wrap']): CSSProperties['flexWrap'] => {
    if (wrap === true) return 'wrap';
    if (wrap === false) return undefined;
    return wrap;
};

export const Flex = ({
    direction,
    alignItems,
    justifyContent,
    gap,
    wrap,
    style,
    className,
    ...props
}: FlexProps) => (
    <div
        {...props}
        className={joinClassNames('dg-flex', className)}
        style={{
            flexDirection: direction,
            alignItems,
            justifyContent,
            gap: spacingValue(gap),
            flexWrap: flexWrapValue(wrap),
            ...style,
        }}
    />
);

export const Box = ({className, ...props}: HTMLAttributes<HTMLDivElement>) => (
    <div {...props} className={joinClassNames('dg-box', className)} />
);

export type CardProps = HTMLAttributes<HTMLDivElement> & {
    view?: string;
    size?: string;
    type?: string;
    theme?: string;
    /**
     * The inset of the content: `md` (the default) is the kit's card padding, `none` is for a card
     * whose content draws its own rows (a table, a list).
     */
    padding?: 'none' | 'md';
};

export const Card = ({
    view = 'filled',
    size,
    type,
    theme,
    padding = 'md',
    className,
    ...props
}: CardProps) => (
    <div
        {...props}
        className={joinClassNames('dg-card', className)}
        data-view={view}
        data-size={size}
        data-type={type}
        data-theme={theme}
        data-padding={padding}
    />
);

export const Divider = ({className, ...props}: HTMLAttributes<HTMLHRElement>) => (
    <hr {...props} className={joinClassNames('dg-divider', className)} />
);

/** Draws an icon: a `GlassIcon` or an icon component. */
export const Icon = ({
    data,
    size = 16,
    className,
    ...props
}: {
    data: IconSource;
    size?: number | string;
    className?: string;
    style?: CSSProperties;
}) => {
    const IconComponent = iconData(data);
    return (
        <IconComponent
            data-native-icon
            {...props}
            className={joinClassNames('dg-icon', className)}
            width={size}
            height={size}
            strokeWidth={1.8}
            aria-hidden="true"
        />
    );
};

export const Skeleton = ({className, style}: {className?: string; style?: CSSProperties}) => (
    <span className={joinClassNames('dg-skeleton', className)} style={style} aria-hidden="true" />
);

export const Loader = ({size = 'm'}: {size?: string}) => (
    <span className="dg-loader" data-size={size} role="status" aria-label="Loading" />
);

export const Spin = Loader;

export const Progress = ({
    value,
    text,
    size,
    theme,
    className,
    'aria-label': ariaLabel,
}: {
    value: number;
    text?: ReactNode;
    size?: string;
    theme?: string;
    className?: string;
    'aria-label'?: string;
}) => (
    <div
        className={joinClassNames('dg-progress', className)}
        data-size={size}
        data-theme={theme}
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value)}
    >
        <span
            className="dg-progress__fill"
            style={{width: `${Math.max(0, Math.min(100, value))}%`}}
        />
        {text ? <span className="dg-progress__text">{text}</span> : null}
    </div>
);

export type LabelProps = HTMLAttributes<HTMLSpanElement> & {
    theme?: string;
    size?: string;
    icon?: ReactNode;
    type?: string;
    copyText?: string;
};

export const Label = ({
    theme = 'normal',
    size,
    icon,
    className,
    children,
    ...props
}: LabelProps) => (
    <span
        {...props}
        className={joinClassNames('dg-label', className)}
        data-theme={theme}
        data-size={size}
    >
        {icon}
        <span>{children}</span>
    </span>
);

export const Alert = ({
    theme = 'info',
    title,
    message,
    className,
    style,
}: {
    theme?: string;
    title?: ReactNode;
    message?: ReactNode;
    className?: string;
    style?: CSSProperties;
}) => (
    <section className={joinClassNames('dg-alert', className)} data-theme={theme} style={style}>
        {title ? <strong className="dg-alert__title">{title}</strong> : null}
        {message ? <div className="dg-alert__message">{message}</div> : null}
    </section>
);

export const Link = ({
    view,
    className,
    ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    view?: string;
}) => <a {...props} className={joinClassNames('dg-link', className)} data-view={view} />;

export {joinClassNames};
