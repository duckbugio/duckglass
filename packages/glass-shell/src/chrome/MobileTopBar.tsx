import {useHeaderMotion} from './headerMotion';
import {
    type FC,
    type ReactNode,
    type RefObject,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import {Link, useLocation} from 'react-router';
import {icons} from '@duckbugio/glass-icons';
import {
    Icon,
    IconButton,
    type IconSource,
    Pressable,
    SvgIcon,
    glassIconOf,
    useLiquidGlassMaterial,
} from '@duckbugio/glass-ui';
import {
    type MobileHeaderAction,
    type MobileHeaderLead,
    type MobileHeaderTitleAction,
    MobileToolbarTarget,
    useMobileNativeHeader,
} from '@duckbugio/glass-ui/internal';
import {
    NativeGlassHeaderSlotContext,
    NativeSemanticPlacementContext,
    NativeSemanticSurfaceContext,
    useNativeGlassControl,
    useNativeGlassNavigate,
    useNativeHeaderSurfaceId,
    useNativeSemanticItem,
    useNativeSemanticSurface,
} from '@duckbugio/glass-ui/native';
import {HeaderActionButton} from '@duckbugio/glass-ui/page';
import {isTauriShell} from '@duckbugio/glass-ui/platform';
import {spaLinkClickHandler} from '../router/links';
import {t} from '../intl';

const ArrowLeft = ({size}: {size: number}) => <SvgIcon icon={icons.arrowLeft} size={size} />;
const ChevronDown = ({size, className}: {size: number; className?: string}) => (
    <SvgIcon icon={icons.chevronDown} size={size} className={className} />
);

type MobileTopBarProps = {
    pageTitle: string;
    pageSubtitle?: string | null;
    /** An icon leading the status line, such as a clock before a next run. */
    pageSubtitleIcon?: IconSource;
    menu?: ReactNode;
    showBackButton: boolean;
    backHref?: string | null;
    onBack: () => void;
    onScrollToTop?: () => void;
    action?: MobileHeaderAction | null;
    /** Custom leading-control (e.g. chat burger) interrupts the back button. */
    lead?: MobileHeaderLead | null;
    /** Interactive header " ⁇ label>" (e.g. project switch). */
    titleAction?: MobileHeaderTitleAction | null;
};

/** A title on one line; when it overflows, the label fades out at its end. */
const HeaderTitleLabel = ({text}: {text: string}) => {
    const ref = useRef<HTMLSpanElement>(null);
    const [overflow, setOverflow] = useState(false);
    useLayoutEffect(() => {
        const node = ref.current;
        if (!node) return undefined;
        const measure = () => setOverflow(node.scrollWidth > node.clientWidth + 1);
        measure();
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
        observer?.observe(node);
        return () => observer?.disconnect();
    }, [text]);
    return (
        <span
            ref={ref}
            className="dg-mobile-header-title__label"
            data-overflow={overflow || undefined}
        >
            {text}
        </span>
    );
};

/** The static title, with an optional status line led by an icon. */
const HeaderPageTitle = ({
    title,
    subtitle,
    icon,
    onScrollToTop,
    titleAction,
    large,
}: {
    title: string;
    subtitle: string | null;
    icon?: IconSource;
    onScrollToTop?: () => void;
    titleAction?: MobileHeaderTitleAction | null;
    large: boolean;
}) => {
    const anchor = useRef<HTMLButtonElement>(null);
    const activate = titleAction?.onClick ?? onScrollToTop;
    const semantic = useNativeSemanticItem(
        anchor,
        {
            id: 'title',
            items: [{id: 'title', title: titleAction?.label ?? title, symbol: ''}],
            onAction: () => activate?.(),
        },
        Boolean(activate),
    );
    if (titleAction) {
        return (
            <Pressable
                ref={anchor}
                type="button"
                className="dg-mobile-header-title dg-mobile-header-title_action"
                inert={semantic.active || undefined}
                onClick={titleAction.onClick}
            >
                <HeaderTitleLabel text={titleAction.label} />
                <ChevronDown size={16} className="dg-mobile-header-title__chevron" />
            </Pressable>
        );
    }
    const Title = onScrollToTop ? 'button' : 'div';
    return (
        <Title
            ref={(node: HTMLButtonElement | HTMLDivElement | null) => {
                anchor.current = onScrollToTop ? (node as HTMLButtonElement | null) : null;
            }}
            inert={semantic.active || undefined}
            type={onScrollToTop ? 'button' : undefined}
            onClick={onScrollToTop}
            aria-label={onScrollToTop ? `${title}, ${t('scrollToTop')}` : undefined}
            className={`dg-mobile-header-title${subtitle ? ' dg-mobile-header-title_with-subtitle' : ''}${large ? ' dg-mobile-header-title_large' : ''}`}
        >
            <HeaderTitleLabel text={title} />
            {subtitle ? (
                <span className="dg-mobile-header-title__subtitle">
                    {icon ? <Icon data={icon} size={12} /> : null}
                    <span className="dg-mobile-header-title__subtitle-text">{subtitle}</span>
                </span>
            ) : null}
        </Title>
    );
};

const MobileBackLink = ({backHref, onBack}: {backHref: string; onBack: () => void}) => {
    const backRef = useRef<HTMLAnchorElement>(null);
    const navigate = useNativeGlassNavigate();
    const nativeBack = useNativeGlassControl(backRef, {
        label: t('back'),
        symbol: 'chevron.left',
        enabled: true,
        onActivate: (event) => {
            if (backHref && event.modifiers && Object.values(event.modifiers).some(Boolean))
                navigate(backHref, event);
            else onBack();
        },
    });
    return (
        <Link
            ref={backRef}
            {...nativeBack}
            to={backHref}
            onClick={spaLinkClickHandler(onBack)}
            className="dg-mobile-header-glass-control dg-mobile-header-glass-control_leading"
            aria-label={t('back')}
        >
            <ArrowLeft size={20} />
        </Link>
    );
};

const MobileLeading = ({
    lead,
    backHref,
    onBack,
    showBackButton,
}: Pick<MobileTopBarProps, 'lead' | 'backHref' | 'onBack' | 'showBackButton'>) => {
    if (lead)
        return (
            <IconButton
                native={glassIconOf(lead.icon) ?? icons.panelLeft}
                className="dg-mobile-header-glass-control dg-mobile-header-glass-control_leading"
                onClick={lead.onClick}
                aria-label={lead.label}
            >
                <Icon data={lead.icon} size={20} />
            </IconButton>
        );
    if (!showBackButton) return null;
    if (backHref) return <MobileBackLink backHref={backHref} onBack={onBack} />;
    return (
        <IconButton
            native={icons.chevronLeft}
            className="dg-mobile-header-glass-control"
            aria-label={t('back')}
            onClick={onBack}
        >
            <ArrowLeft size={20} />
        </IconButton>
    );
};

const MobileAction = ({action}: {action: MobileHeaderAction}) => (
    <HeaderActionButton
        action={action}
        className="dg-mobile-header-glass-control dg-mobile-header-glass-control_trailing"
    />
);

export const MobileTopBar: FC<MobileTopBarProps> = ({
    pageTitle,
    pageSubtitle = null,
    pageSubtitleIcon,
    menu,
    showBackButton,
    onBack,
    onScrollToTop,
    backHref,
    action,
    lead,
    titleAction,
}) => {
    const edgeEpoch = useLocation().key;
    const surface = useMobileNativeHeader();
    const menuControl = lead || showBackButton ? null : menu;
    const hasLeading = Boolean(lead) || showBackButton || Boolean(menuControl);
    // With nothing before it the title is the tab's own name: large, from the page's edge.
    const large = !hasLeading && !titleAction && !pageSubtitle;
    const {
        anchor,
        id,
        active: native,
    } = useHeaderSurface(surface, {
        pageTitle,
        pageSubtitle,
        titleAction,
        onScrollToTop,
        large,
    });
    // The glossy header material imitates Liquid Glass; without it (unsupported
    // or turned off) the header controls share the flat workspace material.
    const glassMaterial = useLiquidGlassMaterial();
    const className = `dg-mobile-header-appbar${hasLeading ? ' dg-mobile-header-appbar_with-back' : ''}${
        action ? ' dg-mobile-header-appbar_with-action' : ''
    }`;

    const leading = (
        <MobileLeading
            lead={lead}
            backHref={backHref}
            onBack={onBack}
            showBackButton={showBackButton}
        />
    );

    return (
        <NativeSemanticSurfaceContext value={surface}>
            <div
                ref={anchor}
                className={className}
                data-glass-material={glassMaterial ? glassMaterial : undefined}
                data-native-semantic-surface="header"
                data-native-header-slot={id}
                data-native-semantic-header-active={native ? true : undefined}
                data-native-edge-epoch={edgeEpoch}
            >
                {hasLeading ? (
                    <div className="dg-mobile-header-leading" data-native-edge-epoch={edgeEpoch}>
                        <NativeSemanticPlacementContext value="leading">
                            <NativeGlassHeaderSlotContext value="back">
                                {menuControl ?? leading}
                            </NativeGlassHeaderSlotContext>
                        </NativeSemanticPlacementContext>
                    </div>
                ) : null}
                <HeaderPageTitle
                    title={pageTitle}
                    subtitle={pageSubtitle}
                    icon={pageSubtitleIcon}
                    onScrollToTop={onScrollToTop}
                    titleAction={titleAction}
                    large={large}
                />
                <div className="dg-mobile-header-actions">
                    <NativeGlassHeaderSlotContext value="action">
                        {action ? <MobileAction action={action} /> : null}
                    </NativeGlassHeaderSlotContext>
                    <MobileToolbarTarget />
                </div>
            </div>
        </NativeSemanticSurfaceContext>
    );
};

type HeaderMetrics = {controlSize?: number; searchLeadingInset?: number};

function headerMetrics(element: HTMLElement): HeaderMetrics {
    const window = element.ownerDocument.defaultView;
    if (!window) return {};
    const style = window.getComputedStyle(element);
    const size = Number.parseFloat(style.getPropertyValue('--dg-mobile-header-control-size'));
    const gap = Number.parseFloat(style.getPropertyValue('--dg-mobile-header-search-gap'));
    const leadingInset = size + gap;
    return {
        controlSize: size > 0 && size <= 128 ? size : undefined,
        searchLeadingInset: leadingInset > 0 ? leadingInset : undefined,
    };
}

function useHeaderMetrics(anchor: RefObject<HTMLDivElement | null>, enabled: boolean) {
    const [metrics, setMetrics] = useState<HeaderMetrics>({});
    useLayoutEffect(() => {
        const element = anchor.current;
        if (!enabled || !element || !isTauriShell()) return undefined;
        const measure = () => {
            const next = headerMetrics(element);
            setMetrics((previous) =>
                previous.controlSize === next.controlSize &&
                previous.searchLeadingInset === next.searchLeadingInset
                    ? previous
                    : next,
            );
        };
        measure();
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
        observer?.observe(element);
        return () => observer?.disconnect();
    }, [anchor, enabled]);
    return metrics;
}

function useHeaderSurface(
    surface: ReturnType<typeof useMobileNativeHeader>,
    {
        pageTitle,
        pageSubtitle,
        onScrollToTop,
        titleAction,
        large,
    }: Pick<MobileTopBarProps, 'pageTitle' | 'pageSubtitle' | 'onScrollToTop' | 'titleAction'> & {
        large: boolean;
    },
) {
    const id = useNativeHeaderSurfaceId();
    const anchor = useRef<HTMLDivElement>(null);
    const metrics = useHeaderMetrics(anchor, Boolean(surface));
    const title = titleAction?.label ?? pageTitle;
    const selectableTitle = Boolean(titleAction);
    const scrollsToTop = Boolean(onScrollToTop);
    const motion = useHeaderMotion();
    const header = useMemo(
        () => ({
            title,
            motion,
            ...metrics,
            subtitle: pageSubtitle ?? undefined,
            titleActionId: selectableTitle || scrollsToTop ? 'title' : undefined,
            titleDisclosure: selectableTitle || undefined,
            titleLarge: large || undefined,
            titleAccessibilityLabel:
                !selectableTitle && scrollsToTop ? `${title}, ${t('scrollToTop')}` : undefined,
        }),
        [title, motion, metrics, pageSubtitle, selectableTitle, scrollsToTop, large],
    );
    const active = useNativeSemanticSurface(anchor, surface, id, header);
    return {anchor, id, active};
}
