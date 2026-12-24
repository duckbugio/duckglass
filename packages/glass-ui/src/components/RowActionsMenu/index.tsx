import {isElement} from '../../lib/dom/guards';
import {useEffect, useRef} from 'react';
import {IconButton} from '../../core/Button';
import {Ellipsis} from '../../lib/icons';
import {DropdownMenu, Icon} from '../../core';
import type {PrepareDropdownMenuGesture} from '../../core/DropdownMenu';
import {NativeGlassScrollContent} from '../../native/NativeGlassScrollContent';
import {getCompactMediaQuery} from '../../layout/breakpoints';
import {useMediaQuery} from '../../lib/useMediaQuery';
import {useRowLongPress} from './useRowLongPress';
import './RowActionsMenu.scss';

type Props = {
    items: Parameters<typeof DropdownMenu>[0]['items'];
    label: string;
    className?: string;
    disabled?: boolean;
    rowSelector?: string;
    /**
     * The parts of a row that lift on a long press on iOS, for a row wider than what it shows (a
     * chat bubble). A press beside them opens nothing. A row without such a part lifts whole.
     */
    previewSelector?: string;
    compact?: boolean;
};

const DEFAULT_ROW = 'tr, .dg-item-card-two-rows, [data-row-actions]';
const OWN_CONTROL =
    'button, input, textarea, select, [contenteditable="true"], [data-row-actions-ignore]';

function listenToRow(
    row: HTMLElement,
    trigger: HTMLButtonElement,
    gesture: ReturnType<typeof useRowLongPress>,
) {
    const accepts = (target: EventTarget | null) => {
        if (!isElement(target)) return false;
        const control = target.closest(OWN_CONTROL);
        return !control || !row.contains(control) || control.matches('[data-row-primary]');
    };
    const touch = (event: TouchEvent) => {
        gesture.cancel();
        if (accepts(event.target))
            gesture.touchStart({
                touches: event.touches,
                currentTarget: row,
                target: event.target,
            });
    };
    const context = (event: MouseEvent) => {
        if (accepts(event.target))
            gesture.contextMenu({currentTarget: row, preventDefault: () => event.preventDefault()});
    };
    const click = (event: MouseEvent) => {
        if (accepts(event.target) && gesture.suppressSelection(event)) {
            // The click that ends a long press opens nothing: not the row, not its link.
            event.preventDefault();
            event.stopPropagation();
        }
    };
    const keydown = (event: KeyboardEvent) => {
        if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
        if (!accepts(event.target) && event.target !== trigger) return;
        event.preventDefault();
        trigger.focus();
        trigger.click();
    };
    row.addEventListener('pointerdown', gesture.pointerDown);
    row.addEventListener('touchstart', touch, {passive: true});
    row.addEventListener('touchmove', gesture.touchMove, {passive: true});
    row.addEventListener('touchend', gesture.cancel);
    row.addEventListener('touchcancel', gesture.cancel);
    row.addEventListener('contextmenu', context);
    row.addEventListener('click', click, true);
    row.addEventListener('keydown', keydown);
    return () => {
        row.removeEventListener('pointerdown', gesture.pointerDown);
        row.removeEventListener('touchstart', touch);
        row.removeEventListener('touchmove', gesture.touchMove);
        row.removeEventListener('touchend', gesture.cancel);
        row.removeEventListener('touchcancel', gesture.cancel);
        row.removeEventListener('contextmenu', context);
        row.removeEventListener('click', click, true);
        row.removeEventListener('keydown', keydown);
    };
}

export const RowActionsMenu = ({
    items,
    label,
    className,
    disabled,
    rowSelector = DEFAULT_ROW,
    previewSelector,
    compact = false,
}: Props) => {
    const trigger = useRef<HTMLButtonElement>(null);
    const prepareMenu = useRef<PrepareDropdownMenuGesture>(null);
    const narrow = useMediaQuery(getCompactMediaQuery());
    const mobile = narrow || compact;
    const gesture = useRowLongPress(
        !disabled,
        prepareMenu,
        () => trigger.current?.click(),
        previewSelector,
    );
    useEffect(() => {
        if (!mobile || !trigger.current) return undefined;
        // Table cells own the visible padding/background; their nested content does not.
        const row =
            (rowSelector === DEFAULT_ROW ? trigger.current.closest('tr') : null) ??
            trigger.current.closest<HTMLElement>(rowSelector);
        return row ? listenToRow(row, trigger.current, gesture) : undefined;
    }, [mobile, rowSelector, gesture]);
    return (
        <NativeGlassScrollContent>
            <span className={mobile ? 'dg-row-actions-menu-anchor' : undefined}>
                <DropdownMenu
                    openOnHover={!mobile}
                    menuGestureRef={mobile ? prepareMenu : undefined}
                    items={items}
                    renderSwitcher={(switcherProps) => (
                        <IconButton
                            {...switcherProps}
                            ref={trigger}
                            type="button"
                            disabled={disabled}
                            className={`dg-row-actions-menu-trigger${className ? ` ${className}` : ''}`}
                            aria-label={label}
                            aria-haspopup="menu"
                            onClick={(event) => {
                                event.stopPropagation();
                                switcherProps.onClick();
                            }}
                        >
                            <Icon data={Ellipsis} size={14} />
                        </IconButton>
                    )}
                />
            </span>
        </NativeGlassScrollContent>
    );
};
