import {useId, useState} from 'react';
import {t} from '../../intl';
import {ConfirmDialog} from '../../components/ConfirmDialog/ConfirmDialog';
import {Dialog} from '../../core';
import {NativeTextInput} from '../../core/NativeTextInput';
import type {FilterShortcut} from './shortcutConfig';
import type {SavedShortcut, SavedShortcuts} from './shortcutStore';

export type ShortcutDraft = Omit<FilterShortcut, 'name'> & {name?: string; scope?: string};
export type ShortcutAction =
    {type: 'edit'; draft: ShortcutDraft} | {type: 'delete'; item: SavedShortcut};

export function ShortcutDialog({
    action,
    shortcuts,
    onExited,
}: {
    action: ShortcutAction;
    shortcuts: SavedShortcuts;
    onExited: (returnToMenu: boolean) => void;
}) {
    if (action.type === 'delete')
        return (
            <ShortcutDeleteDialog
                name={action.item.name}
                onDelete={() => shortcuts.remove(action.item)}
                onExited={() => onExited(true)}
            />
        );
    return (
        <ShortcutEditorDialog
            initialName={action.draft.name}
            onSave={(name) => shortcuts.saveShortcut({...action.draft, name})}
            saving={shortcuts.saving}
            onExited={onExited}
        />
    );
}

function ShortcutEditorDialog({
    initialName,
    onSave,
    onExited,
    saving,
}: {
    initialName?: string;
    onSave: (name: string) => Promise<boolean>;
    onExited: (returnToMenu: boolean) => void;
    saving: boolean;
}) {
    const formId = useId();
    const [exit, setExit] = useState<'back' | 'saved' | null>(null);
    const [name, setName] = useState(initialName ?? '');
    const [failed, setFailed] = useState(false);
    const title = t(
        initialName === undefined ? 'filterShortcuts.createTitle' : 'filterShortcuts.renameTitle',
    );
    const trimmedName = name.trim();
    const canSave = Boolean(trimmedName && trimmedName !== initialName);
    const back = () => {
        if (!saving) setExit('back');
    };
    const save = async (value: string) => {
        const nextName = value.trim();
        if (!nextName || nextName === initialName || saving) return;
        setFailed(false);
        if (await onSave(nextName)) setExit('saved');
        else setFailed(true);
    };
    return (
        <Dialog
            open={exit === null}
            title={title}
            onClose={back}
            onExited={() => onExited(exit === 'back')}
            size="s"
            backButton
            disableOutsideClick={saving}
            disableVisuallyHiddenDismiss={saving}
        >
            <Dialog.Header caption={title} />
            <Dialog.Body>
                <form
                    id={formId}
                    onSubmit={async (event) => {
                        event.preventDefault();
                        await save(name);
                    }}
                >
                    <NativeTextInput
                        label={t('filterShortcuts.name')}
                        placeholder={t('filterShortcuts.namePlaceholder')}
                        value={name}
                        onUpdate={setName}
                        onSubmit={save}
                        maxLength={80}
                        disabled={saving}
                    />
                    {failed && <div role="alert">{t('common.error')}</div>}
                </form>
            </Dialog.Body>
            <Dialog.Footer
                textButtonApply={t(initialName === undefined ? 'common.create' : 'common.save')}
                textButtonCancel={t('common.cancel')}
                onClickButtonCancel={back}
                propsButtonApply={{type: 'submit', form: formId, disabled: !canSave}}
                propsButtonCancel={{disabled: saving}}
                loading={saving}
            />
        </Dialog>
    );
}

function ShortcutDeleteDialog({
    name,
    onDelete,
    onExited,
}: {
    name: string;
    onDelete: () => Promise<void>;
    onExited: () => void;
}) {
    const [open, setOpen] = useState(true);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const confirm = async () => {
        if (loading) return;
        setLoading(true);
        setFailed(false);
        try {
            await onDelete();
            setOpen(false);
        } catch {
            setFailed(true);
        } finally {
            setLoading(false);
        }
    };
    return (
        <ConfirmDialog
            open={open}
            title={t('filterShortcuts.removeTitle')}
            message={t('filterShortcuts.removeDescription', {name})}
            confirmLabel={t('common.delete')}
            cancelLabel={t('common.cancel')}
            showCancelInSheet
            loading={loading}
            error={failed ? t('common.error') : undefined}
            onConfirm={confirm}
            onOpenChange={setOpen}
            onExited={onExited}
        />
    );
}
