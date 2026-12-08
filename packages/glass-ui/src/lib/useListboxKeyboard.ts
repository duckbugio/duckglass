import {type KeyboardEvent, type RefObject, useEffect, useRef} from 'react';

/** Keep custom single-choice popups usable like their native select counterpart. */
export function useListboxKeyboard(
    ref: RefObject<HTMLElement | null>,
    open: boolean,
    value: string,
) {
    const typed = useRef({text: '', at: 0});
    useEffect(() => {
        if (!open) return undefined;
        const frame = requestAnimationFrame(() => {
            ref.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
        });
        return () => cancelAnimationFrame(frame);
    }, [open, value, ref]);
    return (event: KeyboardEvent<HTMLElement>) => {
        const options = [
            ...(ref.current?.querySelectorAll<HTMLElement>('[role="option"]:not(:disabled)') ?? []),
        ];
        if (!options.length) return;
        const current = options.indexOf(document.activeElement as HTMLElement);
        let next: number | undefined;
        if (event.key === 'ArrowDown') next = (current + 1) % options.length;
        if (event.key === 'ArrowUp') next = (current - 1 + options.length) % options.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = options.length - 1;
        if (event.key.length === 1 && event.key !== ' ' && !event.metaKey && !event.ctrlKey) {
            const now = Date.now();
            typed.current = {
                text:
                    (now - typed.current.at < 700 ? typed.current.text : '') +
                    event.key.toLocaleLowerCase(),
                at: now,
            };
            next = options.findIndex((option) =>
                option.textContent?.trim().toLocaleLowerCase().startsWith(typed.current.text),
            );
        }
        if (next === undefined || next < 0) return;
        event.preventDefault();
        options[next].focus();
    };
}
