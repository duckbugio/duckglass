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
export const ArrowRotateLeft = iconComponent(icons.rotateCcw);
export const ArrowUpRightFromSquare = iconComponent(icons.externalLink);
export const Calendar = iconComponent(icons.calendar);
export const Check = iconComponent(icons.check);
export const ChevronDown = iconComponent(icons.chevronDown);
export const ChevronLeft = iconComponent(icons.chevronLeft);
export const ChevronRight = iconComponent(icons.chevronRight);
export const CircleAlert = iconComponent(icons.circleAlert);
export const CircleCheck = iconComponent(icons.circleCheck);
export const CircleQuestion = iconComponent(icons.circleHelp);
export const CodeMerge = iconComponent(icons.gitMerge);
export const CodePullRequest = iconComponent(icons.gitPullRequest);
export const Copy = iconComponent(icons.copy);
export const Cube = iconComponent(icons.box);
export const Ellipsis = iconComponent(icons.ellipsis);
export const Eye = iconComponent(icons.eye);
export const FaceRobot = iconComponent(icons.bot);
export const FileText = iconComponent(icons.fileText);
export const Flag = iconComponent(icons.flag);
export const Funnel = iconComponent(icons.funnel);
export const FunnelXmark = iconComponent(icons.funnelX);
export const Gear = iconComponent(icons.settings);
export const Globe = iconComponent(icons.globe);
export const HeartPulse = iconComponent(icons.heartPulse);
export const House = iconComponent(icons.house);
export const Info = iconComponent(icons.info);
export const LayoutCells = iconComponent(icons.layoutGrid);
export const List = iconComponent(icons.list);
export const ListCheck = iconComponent(icons.listChecks);
export const ListFilter = iconComponent(icons.listFilter);
export const Lock = iconComponent(icons.lock);
export const MapIcon = iconComponent(icons.map);
export const Minus = iconComponent(icons.minus);
export const Pencil = iconComponent(icons.pencil);
export const Person = iconComponent(icons.user);
export const Persons = iconComponent(icons.users);
export const PlugConnection = iconComponent(icons.plug);
export const Plus = iconComponent(icons.plus);
export const Pulse = iconComponent(icons.activity);
export const QuestionMark = iconComponent(icons.questionMark);
export const Rocket = iconComponent(icons.rocket);
export const RotateCcw = iconComponent(icons.rotateCcw);
export const Tag = iconComponent(icons.tag);
export const TrashBin = iconComponent(icons.trash2);
export const TriangleAlert = iconComponent(icons.triangleAlert);
export const X = iconComponent(icons.close);
export const CircleExclamation = CircleAlert;
export const SearchIcon = ({size = 18, ...props}: SvgIconProps) => (
    <SvgIcon icon={icons.search} size={size} {...props} />
);
export const TriangleExclamation = TriangleAlert;
export const Xmark = X;
export const Magnifier = SearchIcon;
