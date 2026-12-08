import {TrashBin} from '../../lib/icons';
import {Icon} from '../../core';
import {RowActionsMenu} from '../RowActionsMenu';
import {t} from '../../intl';
import './CardDeleteMenu.scss';

type CardDeleteMenuProps = {
    onDelete: () => void;
    disabled?: boolean;
    /** Accessible name of the "…" trigger. */
    label?: string;
    /** Menu item text when the item should be named, e.g. "Delete Git account X". */
    deleteLabel?: string;
    /** Why a disabled delete is unavailable, printed under it: a tooltip never fires on a disabled item. */
    disabledHint?: string;
};

/**
 * Deleting a card lives behind "…", like the other row menus (calls, chats,
 * log groups), instead of a red button repeated on every card of a list.
 */
export const CardDeleteMenu = ({
    onDelete,
    disabled,
    label,
    deleteLabel,
    disabledHint,
}: CardDeleteMenuProps) => {
    const text = deleteLabel ?? t('common.delete');
    return (
        <RowActionsMenu
            label={label ?? t('common.itemActions')}
            items={[
                {
                    text:
                        disabled && disabledHint ? (
                            <span className="dg-card-delete-menu__text">
                                <span>{text}</span>
                                <span className="dg-card-delete-menu__hint">{disabledHint}</span>
                            </span>
                        ) : (
                            text
                        ),
                    theme: 'danger',
                    symbol: 'trash',
                    iconStart: <Icon data={TrashBin} size={16} />,
                    disabled,
                    action: onDelete,
                },
            ]}
        />
    );
};
