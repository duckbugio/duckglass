import {type GlassIcon, icons} from '@duckbug/glass-icons';
import type {ComponentType, SVGProps} from 'react';

export type SvgIconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & {
    /** Width and height in px; default 24, the artwork's grid. */
    size?: number | string;
};

const camel = (name: string) => name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

/** The root attributes of a GlassIcon as React props. */
export const svgRootProps = (icon: GlassIcon): Record<string, string> =>
    Object.fromEntries(Object.entries(icon.attrs).map(([name, value]) => [camel(name), value]));

/**
 * Draws a GlassIcon as an `<svg>` element (the DOM shape CSS and tests select), sized like the
 * icon components the kit used before: `size` or `width`/`height`, `strokeWidth`.
 */
export function SvgIcon({
    icon,
    size = 24,
    width = size,
    height = size,
    ...props
}: SvgIconProps & {icon: GlassIcon}) {
    return (
        <svg
            data-native-icon
            aria-hidden="true"
            focusable="false"
            {...svgRootProps(icon)}
            {...props}
            width={width}
            height={height}
            // The artwork is the kit's own generated markup (glass-icons validates every drawing).
            dangerouslySetInnerHTML={{__html: icon.body}}
        />
    );
}

/** A component for one icon, for places that take an icon component. */
export function iconComponent(icon: GlassIcon): ComponentType<SvgIconProps> {
    const Component = (props: SvgIconProps) => <SvgIcon icon={icon} {...props} />;
    Component.displayName = `Icon(${icon.name})`;
    return Component;
}

// The kit's internal icon components, named as at their call sites.
export const ArrowDown = iconComponent(icons.arrowDown);
export const ArrowLeft = iconComponent(icons.arrowLeft);
export const ArrowUpRightFromSquare = iconComponent(icons.externalLink);
export const Check = iconComponent(icons.check);
export const ChevronDown = iconComponent(icons.chevronDown);
export const ChevronLeft = iconComponent(icons.chevronLeft);
export const ChevronRight = iconComponent(icons.chevronRight);
export const CircleAlert = iconComponent(icons.circleAlert);
export const CircleExclamation = CircleAlert;
export const CircleCheck = iconComponent(icons.circleCheck);
export const CircleQuestion = iconComponent(icons.circleHelp);
export const CodeMerge = iconComponent(icons.gitMerge);
export const Copy = iconComponent(icons.copy);
export const Ellipsis = iconComponent(icons.ellipsis);
export const FileText = iconComponent(icons.fileText);
export const Info = iconComponent(icons.info);
export const List = iconComponent(icons.list);
export const Lock = iconComponent(icons.lock);
export const Minus = iconComponent(icons.minus);
export const Persons = iconComponent(icons.users);
export const Plus = iconComponent(icons.plus);
export const SearchIcon = ({size = 18, ...props}: SvgIconProps) => (
    <SvgIcon icon={icons.search} size={size} {...props} />
);
export const TrashBin = iconComponent(icons.trash2);
export const TriangleAlert = iconComponent(icons.triangleAlert);
export const TriangleExclamation = TriangleAlert;
export const X = iconComponent(icons.close);
export const Xmark = X;
