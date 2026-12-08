import {type ButtonHTMLAttributes, forwardRef} from 'react';

import './ChoiceItem.scss';

export type ChoiceItemProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    selected?: boolean;
};

/** Shared interaction material for selectable items inside menus. */
export const ChoiceItem = forwardRef<HTMLButtonElement, ChoiceItemProps>(
    ({className, selected = false, ...props}, ref) => (
        <button
            ref={ref}
            className={['dg-choice-item', selected ? 'dg-choice-item--selected' : '', className]
                .filter(Boolean)
                .join(' ')}
            data-ui-token-role="dg-choice-material"
            {...props}
        />
    ),
);

ChoiceItem.displayName = 'ChoiceItem';
