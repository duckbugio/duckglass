import type {ComponentProps} from 'react';

export function SplitPane({
    className,
    singlePane = false,
    ...props
}: ComponentProps<'div'> & {singlePane?: boolean}) {
    return (
        <div
            {...props}
            className={['dg-split-pane', singlePane ? 'dg-split-pane--single' : '', className]
                .filter(Boolean)
                .join(' ')}
        />
    );
}
