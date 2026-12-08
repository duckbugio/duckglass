import {FileText, SearchIcon} from '../lib/icons';
import type {ReactNode, SVGProps} from 'react';

export type AppIconName =
    | 'branch'
    | 'check'
    | 'chevron-down'
    | 'chevron-right'
    | 'clock'
    | 'close'
    | 'collapse'
    | 'cube'
    | 'error'
    | 'file'
    | 'folder'
    | 'grid'
    | 'list'
    | 'log'
    | 'more'
    | 'people'
    | 'pencil'
    | 'plus'
    | 'pulse'
    | 'pull-request'
    | 'search'
    | 'send'
    | 'sidebar'
    | 'sparkles'
    | 'star'
    | 'star-filled'
    | 'trash'
    | 'drag';

type AppIconProps = Omit<SVGProps<SVGSVGElement>, 'children' | 'name'> & {
    name: AppIconName;
    size?: number;
};

const paths: Record<Exclude<AppIconName, 'log' | 'search'>, ReactNode> = {
    branch: (
        <>
            <circle cx="6" cy="5" r="2.25" />
            <circle cx="18" cy="7" r="2.25" />
            <circle cx="18" cy="18" r="2.25" />
            <path d="M6 7.25v7.5A3.25 3.25 0 0 0 9.25 18h6.5M8.25 7h7.5" />
        </>
    ),
    check: <path d="m5 12.5 4.25 4.25L19 7" />,
    'chevron-down': <path d="m6.5 9 5.5 5.5L17.5 9" />,
    'chevron-right': <path d="m9 6.5 5.5 5.5L9 17.5" />,
    clock: (
        <>
            <circle cx="12" cy="12" r="8.75" />
            <path d="M12 7.25V12l3.25 2" />
        </>
    ),
    close: <path d="m6.5 6.5 11 11m0-11-11 11" />,
    collapse: (
        <>
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="M9 4v16m7-11-3 3 3 3" />
        </>
    ),
    cube: (
        <>
            <path d="m12 2.75 8.25 4.5v9.5L12 21.25l-8.25-4.5v-9.5L12 2.75Z" />
            <path d="m4.1 7.45 7.9 4.3 7.9-4.3M12 11.75v9.5" />
        </>
    ),
    error: (
        <>
            <path d="M10.25 4.4 2.9 17.15A2 2 0 0 0 4.63 20h14.74a2 2 0 0 0 1.73-2.85L13.75 4.4a2 2 0 0 0-3.5 0Z" />
            <path d="M12 8v5.25m0 3.25h.01" />
        </>
    ),
    file: (
        <>
            <path d="M7.5 2.75H13l5 5v11.5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4.25a1.5 1.5 0 0 1 1.5-1.5Z" />
            <path d="M13 2.75v3.5a1.5 1.5 0 0 0 1.5 1.5H18" />
        </>
    ),
    folder: (
        <path d="M2.75 6.5A2.5 2.5 0 0 1 5.25 4h4l2 2h7.5a2.5 2.5 0 0 1 2.5 2.5v8.75a2.5 2.5 0 0 1-2.5 2.5H5.25a2.5 2.5 0 0 1-2.5-2.5V6.5Z" />
    ),
    grid: (
        <path d="M4 4h4v4H4zm0 6h4v4H4zm4 6H4v4h4zm2-12h4v4h-4zm4 6h-4v4h4zm-4 6h4v4h-4zM20 4h-4v4h4zm-4 6h4v4h-4zm4 6h-4v4h4z" />
    ),
    list: <path d="M3 7h18v2H3zm0 4h18v2H3zm0 4h18v2H3z" />,
    more: (
        <>
            <circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none" />
            <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
            <circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none" />
        </>
    ),
    people: (
        <>
            <circle cx="9" cy="8" r="3" />
            <path d="M3.75 19v-1.25A4.75 4.75 0 0 1 8.5 13h1A4.75 4.75 0 0 1 14.25 17.75V19" />
            <path d="M15 5.3a3 3 0 0 1 0 5.4m1.5 2.65a4.75 4.75 0 0 1 3.75 4.65v1" />
        </>
    ),
    pencil: (
        <>
            <path d="m14.25 5.25 4.5 4.5L8.5 20H4v-4.5L14.25 5.25Z" />
            <path d="m12.25 7.25 4.5 4.5M14.25 5.25l1.5-1.5a2.12 2.12 0 0 1 3 3l-1.5 1.5" />
        </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    pulse: <path d="M2.5 12h4l2.25-5.5 4.15 11 2.6-5.5h6" />,
    'pull-request': (
        <>
            <circle cx="6" cy="5" r="2.25" />
            <circle cx="6" cy="19" r="2.25" />
            <circle cx="18" cy="19" r="2.25" />
            <path d="M6 7.25v9.5M14 5h1a3 3 0 0 1 3 3v8.75M14 2l-3 3 3 3" />
        </>
    ),
    send: <path d="M12 19V5m-6 6 6-6 6 6" />,
    sidebar: (
        <>
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="M9 4v16" />
        </>
    ),
    sparkles: (
        <>
            <path d="M12 3.25c.35 3.18 1.93 4.77 5.1 5.1-3.17.34-4.75 1.93-5.1 5.1-.35-3.17-1.93-4.76-5.1-5.1 3.17-.33 4.75-1.92 5.1-5.1Z" />
            <path d="M18.25 14.25c.2 1.85 1.13 2.77 2.95 2.95-1.82.2-2.75 1.12-2.95 2.95-.2-1.83-1.13-2.75-2.95-2.95 1.82-.18 2.75-1.1 2.95-2.95ZM5.25 14.1c.16 1.32.82 1.98 2.15 2.15-1.33.15-1.99.82-2.15 2.15-.16-1.33-.82-2-2.15-2.15 1.33-.17 1.99-.83 2.15-2.15Z" />
        </>
    ),
    star: (
        <path d="m12 3 2.7 5.47 6.04.88-4.37 4.26 1.03 6.02L12 16.8l-5.4 2.83 1.03-6.02-4.37-4.26 6.04-.88L12 3Z" />
    ),
    'star-filled': (
        <path d="m12 3 2.7 5.47 6.04.88-4.37 4.26 1.03 6.02L12 16.8l-5.4 2.83 1.03-6.02-4.37-4.26 6.04-.88L12 3Z" />
    ),
    trash: (
        <>
            <path d="M4.5 7h15M9 7V4h6v3m3 0-1 14H7L6 7" />
            <path d="M10 11v6m4-6v6" />
        </>
    ),
    drag: (
        <>
            <circle cx="8" cy="6" r="1" fill="currentColor" stroke="none" />
            <circle cx="16" cy="6" r="1" fill="currentColor" stroke="none" />
            <circle cx="8" cy="12" r="1" fill="currentColor" stroke="none" />
            <circle cx="16" cy="12" r="1" fill="currentColor" stroke="none" />
            <circle cx="8" cy="18" r="1" fill="currentColor" stroke="none" />
            <circle cx="16" cy="18" r="1" fill="currentColor" stroke="none" />
        </>
    ),
};

export const AppIcon = ({name, size = 18, ...props}: AppIconProps) => {
    if (name === 'search') return <SearchIcon {...props} size={size} />;
    if (name === 'log') {
        return <FileText {...props} size={size} aria-hidden="true" focusable="false" />;
    }

    const solid = name === 'grid' || name === 'list';
    const filled = name === 'star-filled' || solid;

    return (
        <svg
            data-native-icon
            {...props}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill={filled ? 'currentColor' : 'none'}
            stroke={solid ? 'none' : 'currentColor'}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
        >
            {paths[name]}
        </svg>
    );
};
