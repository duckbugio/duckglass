import type {ButtonHTMLAttributes, HTMLAttributes, PropsWithChildren, ReactNode} from 'react';

/** The tone of a menu item: `danger` for destructive actions. */
export type MenuItemTheme = 'normal' | 'danger';

type MenuItemProps = PropsWithChildren<
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & {theme?: MenuItemTheme}
>;

const MenuItem = ({children, theme, ...props}: MenuItemProps) => (
    <button {...props} type="button" className="dg-menu__item" data-theme={theme} role="menuitem">
        {children}
    </button>
);

const MenuLabel = ({children}: PropsWithChildren) => (
    <div className="dg-menu__label">{children}</div>
);

const MenuGroup = ({label, children}: PropsWithChildren<{label?: ReactNode}>) => (
    <div className="dg-menu__group" role="group">
        {label ? <MenuLabel>{label}</MenuLabel> : null}
        {children}
    </div>
);

const MenuBase = ({
    children,
    size,
    ...props
}: PropsWithChildren<{size?: string}> & HTMLAttributes<HTMLDivElement>) => (
    <div {...props} className="dg-menu" data-size={size} role="menu">
        {children}
    </div>
);

export const Menu = Object.assign(MenuBase, {Item: MenuItem, Group: MenuGroup, Label: MenuLabel});
