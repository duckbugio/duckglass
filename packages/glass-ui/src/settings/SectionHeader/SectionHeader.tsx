import {type ReactNode, useContext} from 'react';
import {intl} from '@duckbug/glass-intl';
import {Text} from '../../core';
import {HeaderTitleContext} from '../../layout/headerTitleContext';
import {SheetTitleContext} from '../../layout/sheetTitleContext';

type SectionHeaderProps = {
    titleKey?: string;
    title?: ReactNode;
    subtitleKey?: string;
    subtitle?: ReactNode;
};

type SectionHeaderViewProps = SectionHeaderProps & {hideTitle?: boolean};

function SectionHeaderView({
    titleKey,
    title,
    subtitleKey,
    subtitle,
    hideTitle,
}: SectionHeaderViewProps) {
    const hasSubtitle = subtitle ? true : Boolean(subtitleKey);
    const showTitle = !hideTitle && (Boolean(titleKey) || (title !== null && title !== undefined));
    if (!showTitle && !hasSubtitle) return null;
    return (
        <div className="dg-section-header">
            {showTitle ? (
                <Text as="h2" variant="header-2" style={{margin: 0}}>
                    {title ?? intl.t(titleKey ?? '')}
                </Text>
            ) : null}
            {hasSubtitle ? (
                <>
                    {showTitle ? <div style={{height: 4}} /> : null}
                    <Text variant="body-2" color="secondary">
                        {subtitle ?? intl.t(subtitleKey ?? '')}
                    </Text>
                </>
            ) : null}
        </div>
    );
}

// The sheet's header, the shell's compact header or a settings layer may already name the
// open section. When this heading says exactly the same, it is dropped instead of repeating
// the header right below it; subsection headings with their own text stay.
export function SectionHeader(props: SectionHeaderProps) {
    const sheetTitle = useContext(SheetTitleContext);
    const headerTitle = useContext(HeaderTitleContext);
    const shown = (sheetTitle ?? headerTitle ?? '').trim();
    const ownTitle = props.title ?? (props.titleKey ? intl.t(props.titleKey) : '');
    const duplicate = typeof ownTitle === 'string' && shown !== '' && ownTitle.trim() === shown;
    return <SectionHeaderView {...props} hideTitle={duplicate} />;
}
