import type {ReactNode} from 'react';
import {Divider, Flex} from '../../core';
import {SectionHeader} from '../SectionHeader';
import './SettingsSection.scss';

export function SettingsSection({
    titleKey,
    subtitleKey,
    actions,
    children,
    className,
}: {
    titleKey?: string;
    subtitleKey?: string;
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    return (
        <section className={['dg-settings-section', className].filter(Boolean).join(' ')}>
            <Flex
                className="dg-settings-section__header"
                alignItems="center"
                justifyContent="space-between"
                gap={3}
                wrap
            >
                <SectionHeader titleKey={titleKey} subtitleKey={subtitleKey} />
                {actions}
            </Flex>
            <Divider />
            <div className="dg-settings-section__body">{children}</div>
        </section>
    );
}
