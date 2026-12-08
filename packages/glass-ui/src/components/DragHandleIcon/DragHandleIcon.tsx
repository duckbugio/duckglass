import type {SVGProps} from 'react';

type DragHandleIconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & {
    size?: number;
};

/** Shared four-dot drag affordance used by workspace cards and columns. */
export const DragHandleIcon = ({size = 16, ...props}: DragHandleIconProps) => (
    <svg
        {...props}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
    >
        <circle cx="8" cy="8" r="1.7" />
        <circle cx="16" cy="8" r="1.7" />
        <circle cx="8" cy="16" r="1.7" />
        <circle cx="16" cy="16" r="1.7" />
    </svg>
);
