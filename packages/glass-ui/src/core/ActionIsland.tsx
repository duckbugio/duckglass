import type {HTMLAttributes} from 'react';

type ActionIslandProps = HTMLAttributes<HTMLDivElement>;

export const ActionIsland = ({className, ...props}: ActionIslandProps) => (
    <div {...props} className={['dg-ui-action-island', className].filter(Boolean).join(' ')} />
);
