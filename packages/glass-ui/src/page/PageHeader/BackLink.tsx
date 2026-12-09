import {useContext, useLayoutEffect, useRef} from 'react';
import {useOptionalLayoutMedia} from '../../layout/layoutMediaContext';
import {useMobileHeaderLead} from '../../layout/headerLeadContext';
import {type PageLeadBack, PageLeadBackContext} from '../../layout/pageLeadContext';
import {useNativeGlassControl} from '../../native/useNativeGlassControl';
import {useNativeGlassNavigate} from '../../native/useNativeGlassNavigate';
import {IconButton} from '../../core/Button';
import {useLinkProps, useNavigation} from '../../navigation/NavigationContext';
import {spaLinkClickHandler} from '../../navigation/spaLinkClickHandler';
import {ArrowLeft, BackArrow} from '../../lib/icons';
import {Icon, Tooltip} from '../../core';
import {t} from '../../intl';
import './BackLink.scss';

type BackLinkProps = {
    to: string;
    label?: string;
    onBack?: () => void;
};

const MobileHeaderBack = ({to, label = t('common.back'), onBack}: BackLinkProps) => {
    const {navigate} = useNavigation();
    useMobileHeaderLead({
        label,
        icon: BackArrow,
        backHref: to,
        onClick: () => (onBack ? onBack() : navigate(to)),
    });
    return null;
};

export const ToolbarBackLink = ({to, label = t('common.back'), onBack}: BackLinkProps) => {
    const spaLinkProps = useLinkProps();
    const ref = useRef<HTMLElement>(null);
    const navigate = useNativeGlassNavigate();
    const link = spaLinkProps(to);
    const native = useNativeGlassControl(ref, {
        label,
        symbol: 'chevron.left',
        onActivate: (action) => {
            if (onBack && !Object.values(action.modifiers ?? {}).some(Boolean)) onBack();
            else navigate(to, action);
        },
    });
    return (
        <Tooltip content={label}>
            <IconButton
                ref={ref}
                {...native}
                {...link}
                onClick={onBack ? spaLinkClickHandler(onBack) : link.onClick}
                tone="secondary"
                className="dg-back-link"
                aria-label={label}
            >
                <Icon data={ArrowLeft} size={18} />
            </IconButton>
        </Tooltip>
    );
};

/** In a toolbar that leads with the screen's Back and title, the page's Back replaces that Back. */
const LeadBack = ({
    claim,
    to,
    label,
    onBack,
}: BackLinkProps & {claim: (back: PageLeadBack | null) => void}) => {
    const onBackRef = useRef(onBack);
    const custom = Boolean(onBack);
    useLayoutEffect(() => {
        onBackRef.current = onBack;
    }, [onBack]);
    useLayoutEffect(() => {
        claim({to, label, onBack: custom ? () => onBackRef.current?.() : undefined});
        return () => claim(null);
    }, [claim, to, label, custom]);
    return null;
};

/**
 * Back of a page opened on its own. On a phone the toolbar floats over the content, so
 * Back becomes the header's one leading control instead: never beside Menu,
 * never over the page's first heading. In a desktop toolbar that already leads with the
 * screen's Back, it takes that place instead of standing beside it.
 */
export const BackLink = (props: BackLinkProps) => {
    const mobile = useOptionalLayoutMedia()?.isMobileLayout;
    const claim = useContext(PageLeadBackContext);
    if (mobile) return <MobileHeaderBack {...props} />;
    if (claim) return <LeadBack {...props} claim={claim} />;
    return <ToolbarBackLink {...props} />;
};
