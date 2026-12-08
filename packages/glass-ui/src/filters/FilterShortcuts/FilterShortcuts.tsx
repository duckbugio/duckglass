import {type ReactNode, type RefObject, useContext, useRef, useState} from 'react';
import {countText, t} from '../../intl';
import type {useHoverDisclosure} from '../../lib/useHoverDisclosure';
import {IconButton} from '../../core/Button';
import {Check, Funnel, ListFilter, Pencil, Plus, TrashBin} from '../../lib/icons';
import {Icon, Menu} from '../../core';
import {isOverlayTriggerBlocked} from '../../core/useOverlayLayer';
import {EmptyState} from '../../components/EmptyState';
import {EmptyStateIconContext} from '../../components/EmptyState/emptyStateIconContext';
import {FilterPopover, FilterSheetModeContext, useFilterControlSheet} from '../FilterSheet';
import {useNativeGlassControl} from '../../native/useNativeGlassControl';
import {type FilterShortcut, type FilterShortcutConfig} from './shortcutConfig';
import {
    FilterShortcutStoreContext,
    type SavedShortcut,
    type SavedShortcuts,
    type UseSavedShortcuts,
} from './shortcutStore';
import {useShortcutDisclosure} from './useShortcutDisclosure';
import {type ShortcutAction, ShortcutDialog, type ShortcutDraft} from './ShortcutDialogs';
import './FilterShortcuts.scss';

export function FilterShortcuts({config}: {config: FilterShortcutConfig}) {
    const useSaved = useContext(FilterShortcutStoreContext);
    const sheet = useFilterControlSheet();
    if (!useSaved) return null;
    const scope = JSON.stringify(config.scope);
    return (
        <FilterSheetModeContext value={sheet}>
            <FilterShortcutsMenu key={scope} useSaved={useSaved} scope={scope} config={config} />
        </FilterSheetModeContext>
    );
}

type ShortcutMenuProps = {
    config: FilterShortcutConfig;
    useSaved: UseSavedShortcuts;
    scope: string;
};

type ShortcutChoice = FilterShortcut | FilterShortcutConfig['builtInShortcuts'][number];

const shortcutKey = (item: ShortcutChoice) =>
    'id' in item ? `saved:${item.id}` : `built-in:${item.name}`;

function useShortcutSelection({config, useSaved, scope}: ShortcutMenuProps) {
    const {legacy} = config;
    const shortcuts = useSaved(
        scope,
        legacy && {scope: JSON.stringify(legacy.scope), filters: legacy.filters},
    );
    const [lastApplied, setLastApplied] = useState<string>();
    const matches = [...shortcuts.saved, ...config.builtInShortcuts].filter(({filters}) =>
        config.isCurrent(filters),
    );
    const selected = matches.find((item) => shortcutKey(item) === lastApplied) ?? matches[0];
    const apply = (item: ShortcutChoice) => {
        if (!config.apply(item.filters)) return false;
        setLastApplied(shortcutKey(item));
        return true;
    };
    return {shortcuts, selected, apply};
}

function FilterShortcutsMenu(props: ShortcutMenuProps) {
    const {config} = props;
    const {shortcuts, selected, apply} = useShortcutSelection(props);
    const anchor = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const [action, setAction] = useState<ShortcutAction | null>(null);
    const pendingAction = useRef<ShortcutAction | null>(null);
    const [error, setError] = useState(false);
    const close = () => {
        setOpen(false);
        setError(false);
    };
    const show = () => {
        if (open || action || pendingAction.current || isOverlayTriggerBlocked(anchor.current))
            return;
        setOpen(true);
        shortcuts.refresh();
    };
    const disclosure = useShortcutDisclosure(open, anchor, (next) => (next ? show() : close()));
    const {sheet, hoverProps, withFocus} = disclosure;
    const openAction = (next: ShortcutAction) => {
        if (sheet) pendingAction.current = next;
        else setAction(next);
        close();
    };
    const afterSheetExit = () => {
        if (pendingAction.current) setAction(pendingAction.current);
        pendingAction.current = null;
    };
    const finishAction = (returnToMenu: boolean) => {
        setAction(null);
        disclosure.setReturned(returnToMenu);
        if (returnToMenu) setOpen(true);
    };
    return (
        <div className="dg-filter-shortcuts" {...hoverProps}>
            <ShortcutTrigger
                anchor={anchor}
                activeCount={config.activeCount}
                name={selected?.name}
                open={open}
                triggerProps={disclosure.triggerProps}
                onActivate={disclosure.openFromActivation}
            />

            <FilterPopover
                title={t('filterShortcuts.title')}
                anchorRef={anchor}
                open={open}
                onClose={close}
                onSheetExited={afterSheetExit}
                placement="bottom-start"
                restoreFocus={withFocus}
                focusOnOpen={withFocus}
                interactionBoundaryId={disclosure.boundaryId}
                className="dg-filter-shortcuts__popover"
            >
                <ShortcutPanel disclosure={disclosure} failed={error || shortcuts.failed}>
                    <ShortcutMenu
                        config={config}
                        saved={shortcuts.saved}
                        selected={selected}
                        loadStatus={shortcuts.loadStatus}
                        onEdit={(draft) => openAction({type: 'edit', draft})}
                        onReset={() => {
                            close();
                            config.reset();
                        }}
                        onApply={(item) => (apply(item) ? close() : setError(true))}
                        onRemove={(item) => openAction({type: 'delete', item})}
                    />
                </ShortcutPanel>
            </FilterPopover>

            {action && (
                <ShortcutDialog action={action} shortcuts={shortcuts} onExited={finishAction} />
            )}
        </div>
    );
}

function ShortcutPanel({
    disclosure: {sheet, boundaryId, hoverProps},
    failed,
    children,
}: {
    disclosure: ReturnType<typeof useShortcutDisclosure>;
    failed: boolean;
    children: ReactNode;
}) {
    return (
        <div
            className="dg-filter-shortcuts__panel"
            data-hover-boundary-id={boundaryId}
            {...hoverProps}
            role={sheet ? undefined : 'dialog'}
            aria-label={sheet ? undefined : t('filterShortcuts.title')}
        >
            {children}
            {failed && <div role="alert">{t('common.error')}</div>}
        </div>
    );
}

function ShortcutTrigger({
    anchor,
    activeCount,
    name,
    open,
    triggerProps,
    onActivate,
}: {
    anchor: RefObject<HTMLButtonElement | null>;
    activeCount: number;
    name?: string;
    open: boolean;
    triggerProps: ReturnType<typeof useHoverDisclosure>['triggerProps'];
    onActivate: () => void;
}) {
    const label = t('filterShortcuts.title');
    const countLabel = activeCount ? countText('filterShortcuts.selected', activeCount) : label;
    const active = activeCount > 0;
    const native = useNativeGlassControl(anchor, {
        label: name ?? label,
        symbol: 'line.3.horizontal.decrease',
        filterRail: true,
        selected: active,
        compact: !name,
        hideTitle: !name,
        badge: name ? undefined : activeCount || undefined,
        onActivate,
    });
    return (
        <button
            ref={anchor}
            {...native}
            className="dg-filter-shortcuts__trigger"
            type="button"
            aria-label={name ? `${label}, ${name}` : countLabel}
            aria-haspopup="dialog"
            aria-expanded={open}
            data-filter-active={active}
            title={name}
            {...triggerProps}
        >
            <Icon data={ListFilter} size={16} />
            {name && <span className="dg-filter-shortcuts__name">{name}</span>}
            {!name && activeCount > 0 && <b aria-hidden="true">{activeCount}</b>}
        </button>
    );
}

type ShortcutMenuContentProps = {
    config: FilterShortcutConfig;
    saved: SavedShortcut[];
    selected?: ShortcutChoice;
    loadStatus: SavedShortcuts['loadStatus'];
    onEdit: (item: ShortcutDraft) => void;
    onReset: () => void;
    onApply: (item: ShortcutChoice) => void;
    onRemove: (item: SavedShortcut) => void;
};

function ShortcutMenu({
    config,
    saved,
    selected,
    loadStatus,
    onEdit,
    onReset,
    onApply,
    onRemove,
}: ShortcutMenuContentProps) {
    const {activeCount, builtInShortcuts} = config;
    const hasShortcuts = builtInShortcuts.length > 0 || saved.length > 0;
    if (!activeCount && !hasShortcuts)
        return loadStatus === 'error' ? null : (
            <EmptyStateIconContext value={<Icon data={ListFilter} size={40} />}>
                <EmptyState
                    className="dg-filter-shortcuts__empty"
                    title={t('filterShortcuts.empty')}
                    description={t('filterShortcuts.emptyDescription')}
                    loading={loadStatus === 'pending'}
                />
            </EmptyStateIconContext>
        );
    return (
        <Menu>
            {activeCount ? (
                <>
                    <Menu.Label>{countText('filterShortcuts.selected', activeCount)}</Menu.Label>
                    <ShortcutMenuActions
                        current={config.current}
                        canCreate={!selected && loadStatus === 'success'}
                        onEdit={onEdit}
                        onReset={onReset}
                    />
                    {hasShortcuts && <div role="separator" className="dg-menu__separator" />}
                </>
            ) : null}
            {saved.length > 0 && (
                <>
                    <Menu.Label>{t('filterShortcuts.saved')}</Menu.Label>
                    <Menu.Group>
                        {saved.map((item) => (
                            <ShortcutRow
                                key={item.id}
                                name={item.name}
                                selected={item === selected}
                                onApply={() => onApply(item)}
                                onRename={() => onEdit(item)}
                                onRemove={() => onRemove(item)}
                            />
                        ))}
                    </Menu.Group>
                </>
            )}
            {builtInShortcuts.length > 0 && (
                <>
                    {saved.length > 0 && <div role="separator" className="dg-menu__separator" />}
                    <Menu.Label>{t('filterShortcuts.builtIn')}</Menu.Label>
                    <Menu.Group>
                        {builtInShortcuts.map((item) => (
                            <ShortcutRow
                                key={item.name}
                                name={item.name}
                                selected={item === selected}
                                onApply={() => onApply(item)}
                            />
                        ))}
                    </Menu.Group>
                </>
            )}
        </Menu>
    );
}

function ShortcutMenuActions({
    current,
    canCreate,
    onEdit,
    onReset,
}: Pick<ShortcutMenuContentProps, 'onEdit' | 'onReset'> & {
    current: FilterShortcutConfig['current'];
    canCreate: boolean;
}) {
    return (
        <Menu.Group>
            {canCreate && (
                <Menu.Item onClick={() => onEdit({id: crypto.randomUUID(), filters: current})}>
                    <Icon data={Plus} />
                    {t('filterShortcuts.create')}
                </Menu.Item>
            )}
            <Menu.Item theme="danger" onClick={onReset}>
                <Icon data={Funnel} />
                {t('filters.clear')}
            </Menu.Item>
        </Menu.Group>
    );
}

function ShortcutRow({
    name,
    selected,
    onApply,
    onRename,
    onRemove,
}: {
    name: string;
    selected: boolean;
    onApply: () => void;
    onRename?: () => void;
    onRemove?: () => void;
}) {
    return (
        <div className="dg-filter-shortcuts__row">
            <Menu.Item onClick={onApply} aria-current={selected ? true : undefined}>
                <span>{name}</span>
                {selected && <Icon data={Check} className="dg-filter-shortcuts__check" />}
            </Menu.Item>
            {onRename && onRemove && (
                <div className="dg-filter-shortcuts__row-actions">
                    <IconButton
                        size="sm"
                        label={t('filterShortcuts.rename', {name})}
                        iconContent={<Icon data={Pencil} />}
                        onClick={onRename}
                    />
                    <IconButton
                        size="sm"
                        label={t('filterShortcuts.remove', {name})}
                        iconContent={<Icon data={TrashBin} />}
                        onClick={onRemove}
                    />
                </div>
            )}
        </div>
    );
}
