import type {ButtonHTMLAttributes, Ref} from 'react';
import './Pressable.scss';

type PressableProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    ref?: Ref<HTMLButtonElement>;
};

/**
 * A clickable surface that is not an action button: a row, a card, a title, a swatch, a
 * disclosure. It carries the kit's cursor and focus ring and nothing else, so the surface
 * keeps its own layout. An action with a label or an icon is `Button` or `IconButton`.
 */
export function Pressable({className, type = 'button', ...props}: PressableProps) {
    return (
        <button
            {...props}
            // The default "submit" would send the form a surface happens to stand in.
            type={type}
            className={className ? `dg-pressable ${className}` : 'dg-pressable'}
        />
    );
}
