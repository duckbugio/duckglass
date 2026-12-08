import {type ReactNode, useId, useRef} from 'react';
import {Icon, Popup} from '../../core';
import {CircleQuestion} from '../../lib/icons';
import {t} from '../../intl';
import {useFieldHelpVisibility} from './useFieldHelpVisibility';
import './FieldHelp.scss';

type FieldHelpProps = {
    /** Optional short title to emphasize field meaning. */
    title?: string;
    /** Related environment variable name (shown in tooltip when set). */
    env?: string;
    /** Field description shown in tooltip. */
    description: ReactNode;
};

export const FieldHelp = ({title, env, description}: FieldHelpProps) => {
    const id = useId();
    const anchorRef = useRef<HTMLButtonElement>(null);
    const {open, show, enter, hide, leave, setOpen, onPointerDown, onPointerCancel, onClick} =
        useFieldHelpVisibility();
    return (
        <>
            <button
                ref={anchorRef}
                type="button"
                className="dg-field-help"
                aria-label={title ? t('common.helpFor', {field: title}) : t('common.help')}
                aria-describedby={open ? id : undefined}
                onMouseEnter={enter}
                onMouseLeave={leave}
                onFocus={show}
                onBlur={hide}
                onPointerDown={onPointerDown}
                onPointerCancel={onPointerCancel}
                onClick={onClick}
            >
                <Icon data={CircleQuestion} size={15} />
            </button>
            <Popup
                open={open}
                anchorRef={anchorRef}
                placement="bottom-end"
                onOpenChange={setOpen}
                className="dg-field-help-popup"
            >
                <div
                    id={id}
                    role="tooltip"
                    className="dg-field-help-content"
                    onMouseEnter={show}
                    onMouseLeave={leave}
                >
                    {title ? <strong>{title}</strong> : null}
                    {env ? <code>{env}</code> : null}
                    <div>{description}</div>
                </div>
            </Popup>
        </>
    );
};
