import {Fragment, type ReactNode, useId, useState} from 'react';
import {HeaderToolbarAction} from '../../layout/toolbarContext';
import {CircleQuestion, QuestionMark} from '../../lib/icons';
import {Button, Dialog, Icon, IconButton} from '../../core';
import {t} from '../../intl';
import './HelpButton.scss';

export const HelpButton = ({
    title,
    summary,
    children,
    toolbar = false,
    mobileHeader = true,
}: {
    title: string;
    summary?: string;
    toolbar?: boolean;
    mobileHeader?: boolean;
    children: ReactNode;
}) => {
    const [open, setOpen] = useState(false);
    const id = useId();
    const Action = toolbar && mobileHeader ? HeaderToolbarAction : Fragment;
    const Trigger = toolbar ? IconButton : Button;
    const appearance = toolbar
        ? ({native: 'questionmark', tone: 'secondary', size: 'md'} as const)
        : ({tone: 'ghost', size: 'sm'} as const);
    return (
        <div className={`dg-help-button${toolbar ? ' dg-help-button--toolbar' : ''}`}>
            {summary && !toolbar ? <p className="dg-help-button__summary">{summary}</p> : null}
            <Action>
                <Trigger
                    {...appearance}
                    className={`dg-help-button__trigger${toolbar ? ' dg-icon-button' : ''}`}
                    aria-label={title}
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    aria-controls={open ? id : undefined}
                    onClick={() => setOpen(true)}
                >
                    <Icon data={toolbar ? QuestionMark : CircleQuestion} size={toolbar ? 20 : 16} />
                    {toolbar ? null : (
                        <span className="dg-help-button__trigger-label">
                            {t('knowledge.help.action')}
                        </span>
                    )}
                </Trigger>
            </Action>
            <Dialog.Form title={title} open={open} onOpenChange={setOpen}>
                <div
                    id={id}
                    className="dg-help-button__content"
                    onClick={(event) => {
                        if ((event.target as HTMLElement).closest('a[href]')) setOpen(false);
                    }}
                >
                    {children}
                </div>
            </Dialog.Form>
        </div>
    );
};
