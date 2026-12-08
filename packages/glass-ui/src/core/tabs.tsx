import {isElement} from '../lib/dom/guards';
import {
    type CSSProperties,
    Children,
    type KeyboardEvent,
    type ReactNode,
    type RefObject,
    cloneElement,
    isValidElement,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import {shouldHandleSpaLinkNavigation} from '../navigation/shouldHandleSpaLinkNavigation';
import {joinClassNames} from './primitives';

type TabProps = {
    id?: string;
    'aria-controls'?: string;
    value: string;
    href?: string;
    icon?: ReactNode;
    children?: ReactNode;
    disabled?: boolean;
    onClick?: () => void;
    selected?: boolean;
    className?: string;
    tabIndex?: number;
};

export const Tab = ({
    id,
    'aria-controls': controls,
    icon,
    children,
    disabled,
    onClick,
    selected,
    className,
    href,
    tabIndex,
}: TabProps) => {
    const content = (
        <>
            {icon ? <span className="dg-tab__icon">{icon}</span> : null}
            <span>{children}</span>
        </>
    );
    const shared = {
        id,
        'aria-controls': controls,
        role: 'tab',
        className: joinClassNames('dg-tab', className),
        'aria-selected': selected,
        tabIndex: disabled ? -1 : (tabIndex ?? 0),
    };
    return href && !disabled ? (
        <a
            {...shared}
            href={href}
            onClick={(event) => {
                if (!onClick || !shouldHandleSpaLinkNavigation(event)) return;
                event.preventDefault();
                onClick();
            }}
        >
            {content}
        </a>
    ) : (
        <button {...shared} type="button" disabled={disabled} onClick={onClick}>
            {content}
        </button>
    );
};

/** One keyboard contract for shared tabs and domain tab layouts. */
export function handleTabListKeyDown(event: KeyboardEvent<HTMLElement>) {
    if ([event.altKey, event.ctrlKey, event.metaKey, event.shiftKey].some(Boolean)) return;
    const root = event.currentTarget;
    const vertical = root.getAttribute('aria-orientation') === 'vertical';
    const forward = vertical ? 'ArrowDown' : 'ArrowRight';
    const backward = vertical ? 'ArrowUp' : 'ArrowLeft';
    if (![forward, backward, 'Home', 'End'].includes(event.key)) return;
    const tabs = Array.from(root.querySelectorAll<HTMLElement>('[role="tab"]')).filter(
        (tab) =>
            tab.closest('[role="tablist"]') === root &&
            !tab.matches(':disabled, [aria-disabled="true"], [hidden]'),
    );
    const target = isElement(event.target)
        ? event.target.closest<HTMLElement>('[role="tab"]')
        : null;
    const current = target ? tabs.indexOf(target) : -1;
    if (current < 0) return;
    event.preventDefault();
    let next =
        event.key === forward
            ? (current + 1) % tabs.length
            : (current + tabs.length - 1) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    tabs[next].focus();
    tabs[next].click();
}

type OverflowEdges = {start: boolean; end: boolean};

/**
 * A horizontal strip hides its scrollbar, so tabs past the edge were simply cut
 * off ("Ac…"). Report which side still has tabs so the strip can fade there,
 * and keep the selected tab inside the visible part.
 */
function useHorizontalOverflowEdges(
    ref: RefObject<HTMLDivElement | null>,
    enabled: boolean,
    selectedValue: string | undefined,
): OverflowEdges {
    const [edges, setEdges] = useState<OverflowEdges>({start: false, end: false});
    const measure = useRef<() => void>(() => {});
    measure.current = () => {
        const strip = ref.current;
        if (!strip || !enabled) return;
        const start = strip.scrollLeft > 1;
        const end = strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1;
        setEdges((previous) =>
            previous.start === start && previous.end === end ? previous : {start, end},
        );
    };
    useLayoutEffect(() => {
        const strip = ref.current;
        if (!strip || !enabled) return undefined;
        const update = () => measure.current();
        strip.addEventListener('scroll', update, {passive: true});
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
        observer?.observe(strip);
        return () => {
            strip.removeEventListener('scroll', update);
            observer?.disconnect();
        };
    }, [ref, enabled]);
    // Counters and labels can arrive after mount and widen the content alone.
    useLayoutEffect(() => measure.current());
    useLayoutEffect(() => {
        const strip = ref.current;
        if (!strip || !enabled) return;
        const selected = strip.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
        if (!selected) return;
        const left = selected.offsetLeft - strip.offsetLeft;
        const right = left + selected.offsetWidth;
        if (left < strip.scrollLeft) strip.scrollLeft = left;
        else if (right > strip.scrollLeft + strip.clientWidth)
            strip.scrollLeft = right - strip.clientWidth;
    }, [ref, enabled, selectedValue]);
    return edges;
}

export const TabList = ({
    value,
    onUpdate,
    children,
    size,
    className,
    style,
    orientation = 'horizontal',
    'aria-label': ariaLabel,
}: {
    value?: string;
    onUpdate?: (value: string) => void;
    children?: ReactNode;
    size?: string;
    className?: string;
    style?: CSSProperties;
    orientation?: 'horizontal' | 'vertical';
    'aria-label'?: string;
}) => {
    const tabs = Children.toArray(children).filter(isValidElement<TabProps>);
    const selected =
        tabs.find(
            (tab) =>
                !tab.props.disabled &&
                (value === undefined ? tab.props.selected : tab.props.value === value),
        ) ?? tabs.find((tab) => !tab.props.disabled);
    const stripRef = useRef<HTMLDivElement>(null);
    const edges = useHorizontalOverflowEdges(
        stripRef,
        orientation === 'horizontal',
        selected?.props.value,
    );
    return (
        <div
            ref={stripRef}
            className={joinClassNames('dg-tabs', className)}
            data-size={size}
            data-overflow-start={edges.start || undefined}
            data-overflow-end={edges.end || undefined}
            role="tablist"
            aria-orientation={orientation}
            aria-label={ariaLabel}
            style={style}
            onKeyDown={handleTabListKeyDown}
        >
            {Children.map(children, (child) =>
                isValidElement<TabProps>(child)
                    ? cloneElement(child, {
                          selected:
                              value === undefined
                                  ? child.props.selected
                                  : child.props.value === value,
                          tabIndex: child.props.value === selected?.props.value ? 0 : -1,
                          onClick: () => {
                              child.props.onClick?.();
                              onUpdate?.(child.props.value);
                          },
                      })
                    : child,
            )}
        </div>
    );
};
