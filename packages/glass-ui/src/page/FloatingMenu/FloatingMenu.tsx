import type {GlassIcon} from '@duckbugio/glass-icons';
import {type ComponentProps, useEffect, useMemo, useRef, useState} from 'react';
import {DropdownMenu} from '../../core';
import {Button} from '../../core/Button';
import {Icon} from '../../core/primitives';
import './FloatingMenu.scss';

export type FloatingMenuProps = {
    /** What the menu does for this screen, said on the button until the page is scrolled. */
    label: string;
    icon: GlassIcon;
    items: ComponentProps<typeof DropdownMenu>['items'];
};

/** Past this the page is being read, and the button keeps only its icon. */
const READING = 24;

/** Whether the page or sheet around the element is scrolled from its top. */
function useReading() {
    const ref = useRef<HTMLDivElement>(null);
    const [reading, setReading] = useState(false);
    useEffect(() => {
        const root = ref.current?.ownerDocument;
        if (!root) return undefined;
        const onScroll = ({target}: Event) => {
            const element = (
                target === root ? root.scrollingElement : target
            ) as HTMLElement | null;
            // A code block or a field scrolls by itself; the page is about as tall as the screen.
            if (!element || element.clientHeight * 2 < root.documentElement.clientHeight) return;
            setReading(element.scrollTop > READING);
        };
        root.addEventListener('scroll', onScroll, {capture: true, passive: true});
        return () => root.removeEventListener('scroll', onScroll, {capture: true});
    }, []);
    return {ref, reading};
}

/**
 * A glass button over the bottom corner of a page or a sheet that opens a menu of actions for
 * what is on screen; the native menu grows out of it. Render it beside the scroll area, never
 * inside: it keeps its last row clear of the button by itself. One per screen.
 */
export function FloatingMenu({label, icon, items}: FloatingMenuProps) {
    const {ref, reading} = useReading();
    const trigger = useMemo(
        () => ({
            label,
            icon,
            text: reading ? undefined : label,
            disclosure: false,
            iconColor: true,
        }),
        [label, icon, reading],
    );
    return (
        <div ref={ref} className="dg-floating-menu" data-reading={reading || undefined}>
            <DropdownMenu
                items={items}
                nativeTrigger={trigger}
                presentation="actions"
                renderSwitcher={(props) => (
                    <Button
                        {...props}
                        tone="secondary"
                        size="lg"
                        className="dg-floating-menu__button"
                        aria-label={label}
                        aria-haspopup="menu"
                    >
                        <Icon data={icon} size={20} />
                        <span className="dg-floating-menu__name">
                            <span>{label}</span>
                        </span>
                    </Button>
                )}
            />
        </div>
    );
}
