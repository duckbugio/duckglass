import {type IconSource} from '@duckbugio/glass-ui';
import {
    useActiveMobileHeaderAction,
    useActiveMobileHeaderLead,
    useActiveMobileHeaderSlot,
    useActiveMobileHeaderTitle,
} from '@duckbugio/glass-ui/internal';
import {useEffect} from 'react';
import {useLocation} from 'react-router';
import {hasBackUnderlay, useInteractiveMobileBack} from '../gestures/useInteractiveMobileBack';
import {isMobileNavigationBlocked, useIosBackSwipe} from '../gestures/useIosBackSwipe';
import {MenuButton} from './MenuButton';
import {MobileTopBar} from './MobileTopBar';
import {scrollMobilePageToTop} from './scrollToTop';

type Props = {
    title: string;
    /** A status line under the title, such as an automation's next run. */
    subtitle?: string | null;
    /** An icon leading the status line, such as a clock before a next run. */
    subtitleIcon?: IconSource;
    backHref: string | null;
    showBackButton?: boolean;
    onBack: () => void;
    onOpenMenu?: () => void;
    menuOpen?: boolean;
    onMenuProgress?: (distance: number) => void;
    onMenuFinish?: (complete: boolean) => void;
    passive?: boolean;
};

function useHeaderBack({
    showBackButton,
    onBack,
    onOpenMenu,
    menuOpen,
    onMenuProgress,
    onMenuFinish,
    passive,
}: Omit<Props, 'title' | 'backHref'>) {
    const lead = useActiveMobileHeaderLead();
    const location = useLocation();
    const back = lead?.onClick ?? onBack;
    const canGoBack = Boolean(lead ?? showBackButton);
    const backGesture = useInteractiveMobileBack(
        back,
        location.key,
        () =>
            passive
                ? null
                : document.querySelector<HTMLElement>(
                      '.dg-app-shell--mobile:not([data-back-underlay] *)',
                  ),
        () => !isMobileNavigationBlocked(),
        {enabled: !passive, destinationKey: lead?.backHref},
    );
    useIosBackSwipe(
        !passive && (canGoBack || Boolean(onOpenMenu)),
        canGoBack ? back : (onOpenMenu ?? back),
        {
            resetKey: location.key,
            ...(canGoBack
                ? {
                      edgeOnly: false,
                      travelWidth: innerWidth,
                      onProgress: (distance) => {
                          if (hasBackUnderlay()) backGesture.progress(distance);
                      },
                      onFinish: backGesture.finish,
                  }
                : {edgeOnly: false, menuOpen, onProgress: onMenuProgress, onFinish: onMenuFinish}),
        },
    );
    const pop = () => {
        if (hasBackUnderlay()) backGesture.finish(true);
        else back();
    };
    return {pop, lead: lead?.backHref ? {...lead, onClick: pop} : lead};
}

/** The phone's navigation bar: Menu on a root, Back on a nested screen, title and actions. */
export const MobileHeader = (props: Props) => {
    const {
        title,
        subtitle,
        subtitleIcon,
        backHref,
        showBackButton = Boolean(backHref),
        onOpenMenu,
        menuOpen = false,
        passive = false,
    } = props;
    const action = useActiveMobileHeaderAction();
    const titleAction = useActiveMobileHeaderTitle();
    const slot = useActiveMobileHeaderSlot();
    const {pop, lead} = useHeaderBack({...props, showBackButton, menuOpen, passive});
    useEffect(() => {
        if (passive) return undefined;
        window.addEventListener('native-glass:scroll-to-top', scrollMobilePageToTop);
        return () =>
            window.removeEventListener('native-glass:scroll-to-top', scrollMobilePageToTop);
    }, [passive]);
    const menu = onOpenMenu ? <MenuButton open={menuOpen} onOpen={onOpenMenu} /> : null;
    return (
        <header
            className="dg-mobile-header"
            onClick={(event) => {
                if (event.target === event.currentTarget) scrollMobilePageToTop();
            }}
        >
            <MobileTopBar
                pageTitle={title}
                pageSubtitle={subtitle}
                pageSubtitleIcon={subtitleIcon}
                menu={menu}
                showBackButton={showBackButton}
                backHref={backHref}
                onBack={pop}
                onScrollToTop={scrollMobilePageToTop}
                action={action}
                lead={lead}
                titleAction={titleAction}
            />
            {slot ? (
                <div className="dg-mobile-header__slot" style={{height: slot.height}}>
                    {slot.node}
                </div>
            ) : null}
        </header>
    );
};
